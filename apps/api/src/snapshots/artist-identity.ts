import { isSpotifyId } from "@repo/common";
import { uniq } from "lodash";
import type { PocketBaseClient } from "../storage/pocketbase";
import { isPocketBaseRecordId } from "../utilities/validation";

type ArtistIdentityRecord = {
    id: string;
    spotifyId: string;
};

type ListArtistIdentitiesOptions = {
    client: PocketBaseClient;
    signal: AbortSignal;
    spotifyIds: string[];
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
                isPocketBaseRecordId(artist.id) &&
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
