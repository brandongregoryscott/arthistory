import type { StoryKind } from "@repo/common";
import type { PostHog } from "posthog-js";
import { POSTHOG_HOST, POSTHOG_KEY } from "@/utils/config";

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

/** Undefined without a key, which turns analytics off. */
let client: Promise<PostHog> | undefined;

/** Page views are recorded from here on, including moves between pages. */
const startAnalytics = () => {
    if (POSTHOG_KEY === "") {
        return;
    }

    client = loadClient();

    // Analytics may be blocked, and the site works the same without it.
    client.catch(() => undefined);
};

const loadClient = async () => {
    // Loaded separately, so it doesn't hold up the page.
    const { posthog } = await import("posthog-js");

    return posthog.init(POSTHOG_KEY, {
        // Skips the feature flags and remote settings we don't use.
        advanced_disable_flags: true,
        api_host: POSTHOG_HOST,
        autocapture: false,
        capture_pageview: "history_change",
        // Nothing is stored in the browser. This also has to be on in PostHog's project settings.
        cookieless_mode: "always",
        disable_external_dependency_loading: true,
        disable_session_recording: true,
        person_profiles: "never",
        rageclick: false,
    });
};

const trackEvent = <TName extends keyof AnalyticsEvents>(
    name: TName,
    properties: AnalyticsEvents[TName]
) => {
    client
        ?.then((posthog) => posthog.capture(name, properties))
        .catch(() => undefined);
};

/** Drops the end of a pasted link, since Spotify's share links identify who shared them. */
const removeLinkParameters = (query: string) => query.replace(/\?\S*=\S*/g, "");

export { removeLinkParameters, startAnalytics, trackEvent };
export type { ArtistSource, RequestSource };
