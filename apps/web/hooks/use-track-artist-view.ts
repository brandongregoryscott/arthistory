import { useEffect, useRef } from "react";
import { trackEvent } from "@/utils/analytics";

type UseTrackArtistViewOptions = {
    artistId: string;
    hasTopSongs: boolean;
    isFound: boolean;
    /** Whether everything on the page has loaded. */
    isReady: boolean;
    isSyncEnabled: boolean;
    readingCount: number;
};

/** Records what an artist's page had to show, once per visit to it. */
const useTrackArtistView = (options: UseTrackArtistViewOptions) => {
    const {
        artistId,
        hasTopSongs,
        isFound,
        isReady,
        isSyncEnabled,
        readingCount,
    } = options;
    const isTracked = useRef(false);

    useEffect(() => {
        if (!isReady || isTracked.current) {
            return;
        }

        isTracked.current = true;
        trackEvent("Artist Viewed", {
            artistId,
            hasTopSongs,
            isFound,
            isSyncEnabled,
            readingCount,
        });
    }, [artistId, hasTopSongs, isFound, isReady, isSyncEnabled, readingCount]);
};

export { useTrackArtistView };
