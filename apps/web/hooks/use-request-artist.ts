import type { RequestArtistOptions, RequestArtistResult } from "@repo/common";
import {
    isNotFoundError,
    isRateLimitError,
    REQUEST_ARTIST_ROUTE,
} from "@repo/common";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { RequestSource } from "@/utils/analytics";
import { Analytics } from "@/utils/analytics";
import { ApiClient } from "@/utils/api-client";
import { LIST_ARTISTS_KEY } from "./use-list-artists";
import { SEARCH_ARTISTS_KEY } from "./use-search-artists-by-name";

type UseRequestArtistOptions = {
    /** Where the visitor asked from. */
    source: RequestSource;
};

/** Turns on weekly updates for an artist, adding them first if they're new. */
const useRequestArtist = (options: UseRequestArtistOptions) => {
    const { source } = options;
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (options: RequestArtistOptions) => {
            const { id } = options;
            const { data, error } = (await ApiClient.post(
                REQUEST_ARTIST_ROUTE.replace(":id", id),
                {}
            )) as RequestArtistResult;

            if (error !== null) {
                throw error;
            }

            return data;
        },
        onError: (error, variables) =>
            Analytics.track("Artist Requested", {
                artistId: variables.id,
                result: getFailure(error),
                source,
            }),
        onSuccess: async (artist) => {
            Analytics.track("Artist Requested", {
                artistId: artist.id,
                result: artist.isTracked ? "resumed" : "added",
                source,
            });

            await Promise.all(
                [LIST_ARTISTS_KEY, SEARCH_ARTISTS_KEY].map((key) =>
                    queryClient.invalidateQueries({ queryKey: [key] })
                )
            );
        },
    });
};

const getFailure = (error: Error) => {
    if (isNotFoundError(error)) {
        return "not found";
    }

    return isRateLimitError(error) ? "rate limited" : "failed";
};

export { useRequestArtist };
