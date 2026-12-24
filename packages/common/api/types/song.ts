/** Stable song identity and display metadata from a public artist page. */
type Song = {
    name: string;
    spotifyId: string;
};

/** Cumulative listens observed on the artist page; null means unavailable. */
type SongSnapshot = {
    listenCount: null | number;
} & Song;

/** One weekly reading of a song on an artist's top list. */
type SongHistoryObservation = {
    capturedAt: string;
    timestamp: string;
} & SongSnapshot;

export type { Song, SongHistoryObservation, SongSnapshot };
