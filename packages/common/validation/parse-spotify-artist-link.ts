const ARTIST_LINK_PATTERN =
    /^(?:https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?artist\/|spotify:artist:)([A-Za-z0-9]{22})\/?(?:[?#].*)?$/;

/** Reads the artist ID from a Spotify share link or URI. */
const parseSpotifyArtistLink = (value: string): string | undefined =>
    ARTIST_LINK_PATTERN.exec(value.trim())?.[1];

export { parseSpotifyArtistLink };
