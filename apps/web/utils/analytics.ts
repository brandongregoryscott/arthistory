import type { StoryKind } from "@repo/common";
import { isEmpty } from "lodash-es";
import { posthog } from "posthog-js";
import { config } from "@/utils/config";

/** The part of the site that led to an artist. */
type ArtistSource =
    "compare page" | "featured artist" | "next artist" | "search" | "shelf";

type RequestSource = "artist page" | "search";

type AnalyticsEvents = {
    "Artist Requested": {
        artistId: string;
        /** "resumed" means they already had some history. */
        result: "added" | "failed" | "not found" | "rate limited" | "resumed";
        source: RequestSource;
    };
    "Artist Searched": {
        isLink: boolean;
        query: string;
        totalCount: number;
    };
    "Artist Selected": {
        artistId: string;
        source: ArtistSource;
        /** Set for shelves, which each hold one kind of story. */
        storyKind?: StoryKind;
    };
    "Artist Viewed": {
        artistId: string;
        hasTopSongs: boolean;
        isFound: boolean;
        isSyncEnabled: boolean;
        readingCount: number;
    };
    "Comparison Changed": {
        action: "added" | "removed";
        artistId: string;
        /** Everyone being compared after the change. */
        artistIds: string[];
    };
    "Spotify Opened": {
        spotifyId: string;
        type: "artist" | "song";
    };
};

class Analytics {
    /** Page views are recorded from here on, including moves between pages. */
    static start() {
        if (isEmpty(config.POSTHOG_KEY)) {
            return;
        }

        posthog.init(config.POSTHOG_KEY, {
            // Skips the feature flags and remote settings we don't use.
            advanced_disable_flags: true,
            api_host: config.POSTHOG_HOST,
            autocapture: false,
            capture_pageview: "history_change",
            // Nothing is stored in the browser. This also has to be on in PostHog's project settings.
            cookieless_mode: "always",
            disable_external_dependency_loading: true,
            disable_session_recording: true,
            person_profiles: "never",
            rageclick: false,
        });
    }

    static track<TName extends keyof AnalyticsEvents>(
        name: TName,
        properties: AnalyticsEvents[TName]
    ) {
        if (isEmpty(config.POSTHOG_KEY)) {
            return;
        }

        posthog.capture(name, properties);
    }
}

export { Analytics };
export type { ArtistSource, RequestSource };
