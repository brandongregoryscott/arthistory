import type { HistoryPoint } from "../artist-history/index.js";

/** `points` are oldest first. */
type ComparedArtist = {
    id: string;
    name: string;
    points: HistoryPoint[];
    slug?: string;
};

export type { ComparedArtist };
