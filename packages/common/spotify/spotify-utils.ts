import { isString } from "lodash-es";

const ARTIST_LINK_PATTERN =
    /^(?:https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?artist\/|spotify:artist:)([A-Za-z0-9]{22})\/?(?:[?#].*)?$/;

class SpotifyUtils {
    static getArtistUrl(id: string): string {
        return `https://open.spotify.com/artist/${id}`;
    }

    static getTrackUrl(id: string): string {
        return `https://open.spotify.com/track/${id}`;
    }

    static isId(value: unknown): value is string {
        return isString(value) && /^[A-Za-z0-9]{22}$/.test(value);
    }

    /** Reads the artist ID from a Spotify share link or URI. */
    static parseArtistLink(value: string): string | undefined {
        return ARTIST_LINK_PATTERN.exec(value.trim())?.[1];
    }
}

export { SpotifyUtils };
