import type { Artist } from "./types/index.js";

/** The API falls back to the ID for artists whose name hasn't been collected. */
const getArtistName = (artist: Artist): string =>
    artist.name === artist.id ? "Unnamed artist" : artist.name;

export { getArtistName };
