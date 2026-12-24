import type { RequestArtistOptions, RequestArtistResult } from "@repo/common";
import { REQUEST_ARTIST_ROUTE } from "@repo/common";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { post } from "@/utils/fetch";
import { LIST_ARTISTS_KEY } from "./use-list-artists";
import { SEARCH_ARTISTS_KEY } from "./use-search-artists-by-name";

/** Turns on weekly updates for an artist, adding them first if they're new. */
const useRequestArtist = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (options: RequestArtistOptions) => {
            const { id } = options;
            const { data, error } = (await post(
                REQUEST_ARTIST_ROUTE.replace(":id", id),
                {}
            )) as RequestArtistResult;

            if (error !== null) {
                throw error;
            }

            return data;
        },
        onSuccess: async () => {
            await Promise.all(
                [LIST_ARTISTS_KEY, SEARCH_ARTISTS_KEY].map((key) =>
                    queryClient.invalidateQueries({ queryKey: [key] })
                )
            );
        },
    });
};

export { useRequestArtist };
