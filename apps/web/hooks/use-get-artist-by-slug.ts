import type { Artist, GetArtistBySlugOptions } from "@repo/common";
import { GET_ARTIST_BY_SLUG_ROUTE, isNotFoundError } from "@repo/common";
import { useQuery } from "@tanstack/react-query";
import { ApiClient } from "@/utils/api-client";

/** `data` is null when no artist has the slug. */
const useGetArtistBySlug = (options: GetArtistBySlugOptions) => {
    const { slug } = options;

    return useQuery({
        queryFn: async () => {
            try {
                return await ApiClient.get<Artist>({
                    params: { slug },
                    route: GET_ARTIST_BY_SLUG_ROUTE,
                });
            } catch (error) {
                if (isNotFoundError(error)) {
                    return null;
                }

                throw error;
            }
        },
        queryKey: ["get-artist-by-slug", slug],
    });
};

export { useGetArtistBySlug };
