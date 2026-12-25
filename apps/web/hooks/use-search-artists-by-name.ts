import type { Artist, SearchArtistsByNameOptions } from "@repo/common";
import { SEARCH_ARTISTS_BY_NAME_ROUTE } from "@repo/common";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { isEmpty } from "lodash-es";
import { ApiClient } from "@/utils/api-client";

const SEARCH_ARTISTS_KEY = "search-artists-by-name";

const useSearchArtistsByName = (options: SearchArtistsByNameOptions) => {
    const { name } = options;

    return useQuery({
        enabled: !isEmpty(name),
        placeholderData: keepPreviousData,
        queryFn: async () =>
            ApiClient.get<Artist[]>({
                query: { name },
                route: SEARCH_ARTISTS_BY_NAME_ROUTE,
            }),
        queryKey: [SEARCH_ARTISTS_KEY, name],
    });
};

export { SEARCH_ARTISTS_KEY, useSearchArtistsByName };
