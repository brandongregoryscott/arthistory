import { SpotifyUtils } from "@repo/common";
import { uniq } from "lodash-es";
import type { PocketbaseClient } from "../storage/pocketbase-client";
import { MISSING_METRIC } from "../../../../pocketbase/hooks/missing-metric.js";
import { isPocketbaseRecordId } from "../utilities/is-pocketbase-record-id";

type ListArtistIdentitiesOptions = {
    client: PocketbaseClient;
    signal: AbortSignal;
    spotifyIds: string[];
};

type ArtistIdentityRecord = {
    id: string;
    spotifyId: string;
};

/** What reading artist and song histories have in common. */
class SnapshotUtils {
    /** The most rows to return for one request. */
    static readonly MAX_SNAPSHOTS = 50000;

    static readonly READ_TIMEOUT_MS = 10000;

    /** Resolves Spotify IDs to record IDs, so history reads can use the artist/week indexes. */
    static async listArtistIdentities(
        options: ListArtistIdentitiesOptions
    ): Promise<ArtistIdentityRecord[]> {
        const { client, signal, spotifyIds } = options;
        const { items } = await client.run((pb) =>
            pb
                .collection("artists")
                .getList<ArtistIdentityRecord>(1, spotifyIds.length, {
                    fields: "id,spotifyId",
                    filter: spotifyIds
                        .map((id) => pb.filter("spotifyId = {:id}", { id }))
                        .join(" || "),
                    signal,
                    skipTotal: true,
                    sort: "spotifyId",
                })
        );
        const isValid =
            uniq(items.map((artist) => artist.spotifyId)).length ===
                items.length &&
            items.every(
                (artist) =>
                    isPocketbaseRecordId(artist.id) &&
                    SpotifyUtils.isId(artist.spotifyId) &&
                    spotifyIds.includes(artist.spotifyId)
            );

        if (!isValid) {
            throw new Error(
                "Snapshot lookup returned an invalid artist identity."
            );
        }

        return items;
    }

    /** Pocketbase's number columns can't be empty, so missing readings are stored as a sentinel. */
    static toMetric(value: number): null | number {
        return value === MISSING_METRIC ? null : value;
    }
}

export { SnapshotUtils };
export type { ArtistIdentityRecord };
