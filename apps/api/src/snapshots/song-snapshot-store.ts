import type { SongHistoryObservation } from "@repo/common";
import { ValidationError } from "@repo/common";
import { isString } from "lodash";
import type { PocketBaseClient } from "../storage/pocketbase";
import { MISSING_METRIC } from "../../../../pocketbase/hooks/constants.js";
import { PAGE_SIZE } from "../storage/pocketbase";
import { isPocketBaseRecordId, isSpotifyId } from "../utilities/validation";
import { listArtistIdentities } from "./artist-identity";
import { MAX_SNAPSHOTS, READ_TIMEOUT_MS } from "./read-limits";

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

type SongSnapshotStoreOptions = {
    client: PocketBaseClient;
};

class SongSnapshotStore {
    readonly #client: PocketBaseClient;

    constructor(options: SongSnapshotStoreOptions) {
        this.#client = options.client;
    }

    async list(id: string): Promise<SongHistoryObservation[]> {
        if (!isSpotifyId(id)) {
            throw new ValidationError("Provide a Spotify artist ID.");
        }

        const signal = AbortSignal.timeout(READ_TIMEOUT_MS);
        const [artist] = await listArtistIdentities({
            client: this.#client,
            signal,
            spotifyIds: [id],
        });

        if (artist == null) {
            return [];
        }

        const observations: SongHistoryObservation[] = [];
        let cursor = "";

        // Songs share a week, so only the record ID can page without skipping any.
        while (true) {
            const page = await this.#client.run((pb) =>
                pb
                    .collection("song_snapshots")
                    .getList<SongSnapshotRecord>(1, PAGE_SIZE, {
                        expand: "song",
                        fields: "id,artist,song,name,weekStart,capturedAt,listenCount,expand.song.spotifyId",
                        filter: pb.filter(
                            "artist = {:artist} && id > {:cursor}",
                            { artist: artist.id, cursor }
                        ),
                        signal,
                        skipTotal: true,
                        sort: "id",
                    })
            );

            for (const record of page.items) {
                const spotifyId = record.expand?.song?.spotifyId;

                if (
                    record.artist !== artist.id ||
                    !isPocketBaseRecordId(record.id) ||
                    record.id <= cursor ||
                    !isSpotifyId(spotifyId) ||
                    !Number.isFinite(Date.parse(record.weekStart)) ||
                    !Number.isFinite(Date.parse(record.capturedAt)) ||
                    !isString(record.name) ||
                    !Number.isSafeInteger(record.listenCount) ||
                    record.listenCount < MISSING_METRIC ||
                    observations.length >= MAX_SNAPSHOTS
                ) {
                    throw new Error(
                        "Invalid song observation or history read limit exceeded."
                    );
                }

                cursor = record.id;
                observations.push({
                    capturedAt: new Date(record.capturedAt).toISOString(),
                    listenCount:
                        record.listenCount === MISSING_METRIC
                            ? null
                            : record.listenCount,
                    name: record.name,
                    spotifyId,
                    timestamp: new Date(record.weekStart).toISOString(),
                });
            }

            if (page.items.length < PAGE_SIZE) {
                break;
            }
        }

        return observations.sort((a, b) => {
            const timestamp = a.timestamp.localeCompare(b.timestamp);

            return timestamp !== 0
                ? timestamp
                : a.spotifyId.localeCompare(b.spotifyId);
        });
    }
}

export { SongSnapshotStore };
