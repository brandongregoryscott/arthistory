import { parseSpotifyArtistLink } from "@repo/common";
import { isEmpty } from "lodash-es";
import { useListArtists } from "./use-list-artists";
import { useSearchArtistsByName } from "./use-search-artists-by-name";

/** Finds artists by name, or the one a Spotify link points to. */
const useFindArtists = (query: string) => {
    const linkedId = parseSpotifyArtistLink(query);
    const isLink = linkedId !== undefined;
    const byName = useSearchArtistsByName({ name: isLink ? "" : query });
    const byLink = useListArtists({ ids: isLink ? [linkedId] : [] });

    if (!isLink) {
        const { data: artists = [], error, isFetching } = byName;

        return {
            artists: isEmpty(query) ? [] : artists,
            error,
            isFetching,
            newArtistId: undefined,
        };
    }

    const { data, error, isFetching, isSuccess } = byLink;
    const linked = data?.[linkedId];

    return {
        artists: linked === undefined ? [] : [linked],
        error,
        isFetching,
        /** Set when the link's artist hasn't been added yet. */
        newArtistId:
            isSuccess && !isFetching && linked === undefined
                ? linkedId
                : undefined,
    };
};

export { useFindArtists };
