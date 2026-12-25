import type { SongHistoryObservation } from "@repo/common";
import { SpotifyUtils, ValidationError } from "@repo/common";
import { isString, sortBy } from "lodash-es";
import type { PocketbaseClient } from "../storage/pocketbase-client";
import { MISSING_METRIC } from "../../../../pocketbase/hooks/missing-metric.js";
import { isPocketbaseRecordId } from "../utilities/is-pocketbase-record-id";
import { SnapshotUtils } from "./snapshot-utils";

type SongSnapshotStoreOptions = {
    client: PocketbaseClient;
};

type SongSnapshotRecord = {
    artist: string;
    capturedAt: string;
    expand?: { song?: { spotifyId: string } };
    id: string;
    listenCount: number;
    name: string;
    song: string;
    weekStart: string;
};

class SongSnapshotStore {
    readonly #client: PocketbaseClient;

    constructor(options: SongSnapshotStoreOptions) {
        this.#client = options.client;
    }

    async list(id: string): Promise<SongHistoryObservation[]> {
        if (!SpotifyUtils.isId(id)) {
            throw new ValidationError("Provide a Spotify artist ID.");
        }

        const signal = AbortSignal.timeout(SnapshotUtils.READ_TIMEOUT_MS);
        const [artist] = await SnapshotUtils.listArtistIdentities({
            client: this.#client,
            signal,
            spotifyIds: [id],
        });

        if (artist == null) {
            return [];
        }

        const observations: SongHistoryObservation[] = [];
        const records = this.#client.readAll<SongSnapshotRecord>({
            collection: "song_snapshots",
            // Songs share a week, so only the record ID can page without skipping any.
            cursorField: "id",
            expand: "song",
            fields: "id,artist,song,name,weekStart,capturedAt,listenCount,expand.song.spotifyId",
            getFilter: (pb, cursor) =>
                pb.filter("artist = {:artist} && id > {:cursor}", {
                    artist: artist.id,
                    cursor,
                }),
            signal,
        });

        for await (const record of records) {
            const spotifyId = record.expand?.song?.spotifyId;

            if (
                record.artist !== artist.id ||
                !isPocketbaseRecordId(record.id) ||
                !SpotifyUtils.isId(spotifyId) ||
                !Number.isFinite(Date.parse(record.weekStart)) ||
                !Number.isFinite(Date.parse(record.capturedAt)) ||
                !isString(record.name) ||
                !Number.isSafeInteger(record.listenCount) ||
                record.listenCount < MISSING_METRIC ||
                observations.length >= SnapshotUtils.MAX_SNAPSHOTS
            ) {
                throw new Error(
                    "Invalid song observation or history read limit exceeded."
                );
            }

            observations.push({
                capturedAt: new Date(record.capturedAt).toISOString(),
                listenCount: SnapshotUtils.toMetric(record.listenCount),
                name: record.name,
                spotifyId,
                timestamp: new Date(record.weekStart).toISOString(),
            });
        }

        return sortBy(observations, ["timestamp", "spotifyId"]);
    }
}

export { SongSnapshotStore };
