import type { Artist } from "@repo/common";

/** Artists who were just added have a page before their first numbers arrive. */
const canOpenArtist = (artist: Artist): boolean =>
    artist.isTracked || artist.syncEnabled;

export { canOpenArtist };
