import type { ComparedArtist } from "@repo/common";
import { toHistoryPoints, getArtistName } from "@repo/common";
import { useQueries } from "@tanstack/react-query";
import { getArtistSnapshotsQuery } from "./use-get-artist-snapshots";
import { useListArtists } from "./use-list-artists";

/** `artist` is undefined while it loads, if it failed, or if the artist isn't tracked. */
type ArtistPick = {
    artist: ComparedArtist | undefined;
    id: string;
    isError: boolean;
    isLoading: boolean;
};

/** Loads each history separately, so adding an artist doesn't reload the others. */
const useComparedArtists = (ids: string[]): ArtistPick[] => {
    const { data: artists, isError, isFetching } = useListArtists({ ids });
    const histories = useQueries({
        queries: ids.map((id) =>
            getArtistSnapshotsQuery({ id, resolution: "weekly" })
        ),
    });

    return ids.map((id, index) => {
        const artist = artists?.[id];
        const history = histories[index];
        const isLoading =
            history?.isLoading === true || (artist === undefined && isFetching);

        return {
            artist:
                artist === undefined || history?.data === undefined
                    ? undefined
                    : {
                          id,
                          name: getArtistName(artist),
                          points: toHistoryPoints(history.data),
                          slug: artist.slug,
                      },
            id,
            isError:
                history?.isError === true || (artist === undefined && isError),
            isLoading,
        };
    });
};

export type { ArtistPick };
export { useComparedArtists };
