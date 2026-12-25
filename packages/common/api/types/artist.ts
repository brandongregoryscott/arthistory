/**
 * Artist display metadata. Unavailable current audience metrics remain null.
 */
type Artist = {
    external_urls: Record<string, string>;
    followers: {
        href: null | string;
        total: null | number;
    };
    genres: string[];
    id: string;
    images: Array<{ height: number; url: string; width: number }>;
    name: string;
    popularity: null | number;
    uri: string;
};

/**
 * Transfer object for returning data to the frontend
 */
type ArtistSnapshot = {
    capturedAt?: string;
    followers: null | number;
    id: string;
    monthlyListeners?: null | number;
    popularity: null | number;
    timestamp: string;
};

/**
 * Historical availability (isTracked) and optional owner-controlled collection state
 */
type ArtistWithTrackingStatus = {
    hasHistory?: boolean;
    isTracked: boolean;
    /** Used in links. Missing until the artist has a name with letters or numbers in it. */
    slug?: string;
    syncEnabled?: boolean;
} & Artist;

export type { Artist, ArtistSnapshot, ArtistWithTrackingStatus };
