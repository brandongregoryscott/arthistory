import { isSpotifyId } from "@repo/common";
import { uniq } from "lodash-es";
import type { PocketbaseClient } from "../storage/pocketbase-client";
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

/** Resolves Spotify IDs to record IDs, so history reads can use the artist/week indexes. */
const listArtistIdentities = async (
    options: ListArtistIdentitiesOptions
): Promise<ArtistIdentityRecord[]> => {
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
        uniq(items.map((artist) => artist.spotifyId)).length === items.length &&
        items.every(
            (artist) =>
                isPocketbaseRecordId(artist.id) &&
                isSpotifyId(artist.spotifyId) &&
                spotifyIds.includes(artist.spotifyId)
        );

    if (!isValid) {
        throw new Error("Snapshot lookup returned an invalid artist identity.");
    }

    return items;
};

export { listArtistIdentities };
export type { ArtistIdentityRecord };
