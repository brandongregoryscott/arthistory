import { SpotifyUtils } from "@repo/common";
import { isEmpty } from "lodash-es";
import { useRef } from "react";
import { useDebounce } from "react-use";
import { Analytics } from "@/utils/analytics";

type UseTrackSearchOptions = {
    /** Whether the results are in for this query. */
    isReady: boolean;
    query: string;
    totalCount: number;
};

/** Long enough that a search isn't recorded while it's still being typed. */
const TRACKING_DEBOUNCE_MS = 1500;

/** Records each search once it settles. Call the returned function to record it right away. */
const useTrackSearch = (options: UseTrackSearchOptions) => {
    const { isReady, query, totalCount } = options;
    const trackedQuery = useRef("");

    const trackSearch = () => {
        if (isEmpty(query) || query === trackedQuery.current) {
            return;
        }

        // Spotify's share links end with a code that identifies who shared them.
        const [queryWithoutCode = ""] = query.split("?");

        trackedQuery.current = query;
        Analytics.track("Artist Searched", {
            isLink: SpotifyUtils.parseArtistLink(query) !== undefined,
            query: queryWithoutCode,
            totalCount,
        });
    };

    useDebounce(
        () => {
            if (isReady) {
                trackSearch();
            }
        },
        TRACKING_DEBOUNCE_MS,
        [query, isReady]
    );

    return trackSearch;
};

export { useTrackSearch };
