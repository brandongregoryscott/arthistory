import type { Artist, ListArtistsOptions } from "@repo/common";
import { LIST_ARTISTS_ROUTE } from "@repo/common";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { isEmpty } from "lodash-es";
import { ApiClient } from "@/utils/api-client";

const LIST_ARTISTS_KEY = "list-artists";

const useListArtists = (options: ListArtistsOptions) => {
    const { ids } = options;

    return useQuery({
        enabled: !isEmpty(ids),
        placeholderData: keepPreviousData,
        queryFn: async () =>
            ApiClient.get<Record<string, Artist>>({
                query: { ids: ids.join(",") },
                route: LIST_ARTISTS_ROUTE,
            }),
        queryKey: [LIST_ARTISTS_KEY, ...ids],
    });
};

export { LIST_ARTISTS_KEY, useListArtists };
