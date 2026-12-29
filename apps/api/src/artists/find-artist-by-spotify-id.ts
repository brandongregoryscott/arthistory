import type { PocketbaseClient } from "../storage/pocketbase-client";

type FindArtistOptions = {
    client: PocketbaseClient;
    /** The fields of `TArtist`, separated by commas. */
    fields: string;
    spotifyId: string;
};

const findArtistBySpotifyId = async <TArtist>(
    options: FindArtistOptions
): Promise<TArtist | undefined> => {
    const { client, fields, spotifyId } = options;
    const { items } = await client.run((pb) =>
        pb.collection("artists").getList<TArtist>(1, 1, {
            fields,
            filter: pb.filter("spotifyId = {:spotifyId}", { spotifyId }),
            skipTotal: true,
        })
    );

    return items[0];
};

export { findArtistBySpotifyId };
