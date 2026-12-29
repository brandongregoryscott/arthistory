import type { Artist } from "@repo/common";
import { isEmpty } from "lodash-es";

/** An artist as Pocketbase stores them. */
type ArtistRecord = {
    aliases: null | string[];
    displayName: string;
    id: string;
    /** The Spotify ID of the artist Spotify merged this one into, who may not be stored. Empty for everyone else. */
    mergedIntoId: string;
    /** Empty until the artist has a name. */
    slug: string;
    spotifyId: string;
    syncEnabled: boolean;
};

/** The fields to request from Pocketbase for an `ArtistRecord`. */
const ARTIST_RECORD_FIELDS =
    "id,spotifyId,slug,displayName,aliases,syncEnabled,mergedIntoId";

const toArtist = (artist: ArtistRecord, hasHistory = false): Artist => ({
    id: artist.spotifyId,
    isTracked: hasHistory,
    name: isEmpty(artist.displayName.trim())
        ? artist.spotifyId
        : artist.displayName,
    slug: isEmpty(artist.slug) ? undefined : artist.slug,
    syncEnabled: artist.syncEnabled,
});

export { ARTIST_RECORD_FIELDS, toArtist };
export type { ArtistRecord };
