import type { ArtistWithTrackingStatus } from "@repo/common";

/** The API falls back to the ID for artists whose name hasn't been collected. */
const getArtistName = (artist: ArtistWithTrackingStatus): string =>
    artist.name === artist.id ? "Unnamed artist" : artist.name;

export { getArtistName };
