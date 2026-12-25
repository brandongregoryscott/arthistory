type Artist = {
    id: string;
    /** Whether they have any stored history. */
    isTracked: boolean;
    /** Their ID until a name has been collected. */
    name: string;
    /** Used in links. Missing until the artist has a name with letters or numbers in it. */
    slug?: string;
    /** Whether they're updated every week. */
    syncEnabled: boolean;
};

/** One reading of an artist's audience. Null means it wasn't available. */
type ArtistSnapshot = {
    capturedAt?: string;
    followers: null | number;
    id: string;
    monthlyListeners?: null | number;
    popularity: null | number;
    timestamp: string;
};

export type { Artist, ArtistSnapshot };
