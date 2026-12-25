import type {
    SearchArtistByNameResult,
    SearchArtistsByNameOptions,
} from "@repo/common";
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
        queryFn: async () => {
            const query = new URLSearchParams({ name });
            const { data, error } = (await ApiClient.get(
                `${SEARCH_ARTISTS_BY_NAME_ROUTE}?${query}`
            )) as SearchArtistByNameResult;

            if (error !== null) {
                throw error;
            }

            return data;
        },
        queryKey: [SEARCH_ARTISTS_KEY, name],
    });
};

export { SEARCH_ARTISTS_KEY, useSearchArtistsByName };
