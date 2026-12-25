import type {
    GetArtistBySlugOptions,
    GetArtistBySlugResult,
} from "@repo/common";
import { GET_ARTIST_BY_SLUG_ROUTE, isNotFoundError } from "@repo/common";
import { useQuery } from "@tanstack/react-query";
import { ApiClient } from "@/utils/api-client";

/** `data` is null when no artist has the slug. */
const useGetArtistBySlug = (options: GetArtistBySlugOptions) => {
    const { slug } = options;

    return useQuery({
        queryFn: async () => {
            try {
                const { data, error } = (await ApiClient.get(
                    GET_ARTIST_BY_SLUG_ROUTE.replace(
                        ":slug",
                        // A function, because "$" is special in replacement text.
                        () => encodeURIComponent(slug)
                    )
                )) as GetArtistBySlugResult;

                if (error !== null) {
                    throw error;
                }

                return data;
            } catch (error) {
                // Caught here so it isn't retried.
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
