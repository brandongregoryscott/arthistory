import type { ArtistSnapshot, SnapshotResolution } from "@repo/common";
import { SpotifyUtils, ValidationError } from "@repo/common";
import { isEmpty, uniq } from "lodash-es";
import type { PocketbaseClient } from "../storage/pocketbase-client";
import { bucketSnapshots } from "./bucket-snapshots";
import { SnapshotUtils } from "./snapshot-utils";

type ArtistSnapshotStoreOptions = {
    client: PocketbaseClient;
    maxSnapshots?: number;
};

type SnapshotRecord = {
    artist: string;
    capturedAt: string;
    followers: number;
    id: string;
    monthlyListeners: number;
    popularity: number;
    weekStart: string;
};

type ListSnapshotsOptions = {
    ids: string[];
    resolution?: SnapshotResolution;
};

const MAX_ARTISTS_PER_REQUEST = 50;

class ArtistSnapshotStore {
    readonly #client: PocketbaseClient;

    readonly #maxSnapshots: number;

    constructor(options: ArtistSnapshotStoreOptions) {
        const { client, maxSnapshots = SnapshotUtils.MAX_SNAPSHOTS } = options;

        if (!Number.isSafeInteger(maxSnapshots) || maxSnapshots < 1) {
            throw new Error("Snapshot read limit must be a positive integer.");
        }

        this.#client = client;
        this.#maxSnapshots = maxSnapshots;
    }

    async list(options: ListSnapshotsOptions) {
        const { ids, resolution = "monthly" } = options;
        const requestedIds = uniq(ids);

        if (
            requestedIds.length > MAX_ARTISTS_PER_REQUEST ||
            requestedIds.some((id) => !SpotifyUtils.isId(id))
        ) {
            throw new ValidationError(
                `Provide at most ${MAX_ARTISTS_PER_REQUEST} valid Spotify artist IDs.`
            );
        }

        if (isEmpty(requestedIds)) {
            return [];
        }

        const signal = AbortSignal.timeout(SnapshotUtils.READ_TIMEOUT_MS);
        const snapshots: ArtistSnapshot[] = [];
        const artists = await SnapshotUtils.listArtistIdentities({
            client: this.#client,
            signal,
            spotifyIds: requestedIds,
        });

        for (const artist of artists) {
            const records = this.#client.readAll<SnapshotRecord>({
                collection: "snapshots",
                cursorField: "weekStart",
                fields: "id,artist,weekStart,capturedAt,followers,monthlyListeners,popularity",
                getFilter: (pb, cursor) =>
                    isEmpty(cursor)
                        ? pb.filter("artist = {:id}", { id: artist.id })
                        : pb.filter("artist = {:id} && weekStart > {:cursor}", {
                              cursor,
                              id: artist.id,
                          }),
                signal,
            });

            for await (const record of records) {
                if (record.artist !== artist.id) {
                    throw new Error(
                        "Snapshot has no matching artist relation."
                    );
                }

                if (
                    !Number.isFinite(Date.parse(record.weekStart)) ||
                    snapshots.length >= this.#maxSnapshots
                ) {
                    throw new Error(
                        "Invalid snapshot or history read limit exceeded."
                    );
                }

                snapshots.push({
                    capturedAt: new Date(record.capturedAt).toISOString(),
                    followers: SnapshotUtils.toMetric(record.followers),
                    id: artist.spotifyId,
                    monthlyListeners: SnapshotUtils.toMetric(
                        record.monthlyListeners
                    ),
                    popularity: SnapshotUtils.toMetric(record.popularity),
                    timestamp: new Date(record.weekStart).toISOString(),
                });
            }
        }

        return bucketSnapshots(snapshots, resolution);
    }
}

export { ArtistSnapshotStore };
