import type { SongSnapshot } from "@repo/common";
import { SpotifyUtils } from "@repo/common";
import { isNumber, isString, isEmpty } from "lodash-es";

type ArtistPage = {
    displayName: string;
    metrics: {
        followers: null | number;
        monthlyListeners: null | number;
        popularity: null;
    };
    songs: null | SongSnapshot[];
    spotifyId: string;
};

/** Stored with names and readings that came from an artist's page. */
const ARTIST_PAGE_SOURCE = "spotify-public-page";

const MAX_ARTIST_PAGE_BYTES = 2 * 1024 * 1024;

const MAX_DISPLAY_NAME_LENGTH = 500;

const parseArtistPage = (html: string, id: string): ArtistPage => {
    if (!SpotifyUtils.isId(id)) {
        throw new Error("Expected a Spotify artist ID.");
    }

    if (Buffer.byteLength(html) > MAX_ARTIST_PAGE_BYTES) {
        throw new Error("Artist page exceeds the response size limit.");
    }

    const script = [
        ...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi),
    ].find((match) =>
        /(?:^|\s)id\s*=\s*["']initialState["']/i.test(match[1] ?? "")
    );

    if (script?.[2] == null || isEmpty(script[2].trim())) {
        throw new Error("Artist page is missing initialState.");
    }

    let state: unknown;

    try {
        state = JSON.parse(
            Buffer.from(script[2].trim(), "base64").toString("utf8")
        );
    } catch {
        throw new Error("Artist page contains invalid initialState JSON.");
    }

    const uri = `spotify:artist:${id}`;
    const artist = asRecord(
        asRecord(asRecord(asRecord(state).entities).items)[uri]
    );

    if (artist.uri !== uri) {
        throw new Error(
            "Artist page identity did not match the requested artist."
        );
    }

    const displayName = asRecord(artist.profile).name;

    if (
        !isString(displayName) ||
        isEmpty(displayName.trim()) ||
        displayName.length > MAX_DISPLAY_NAME_LENGTH
    ) {
        throw new Error("Artist page is missing a valid display name.");
    }

    const stats = asRecord(artist.stats);

    return {
        displayName: displayName.trim(),
        metrics: {
            followers: nullableCount(stats.followers),
            monthlyListeners: nullableCount(stats.monthlyListeners),
            popularity: null,
        },
        songs: parseSongs(artist),
        spotifyId: id,
    };
};

// Only inspect the top tracks embedded in this artist's page; never resolve links.
const parseSongs = (artist: Record<string, unknown>) => {
    const { items } = asRecord(asRecord(artist.discography).topTracks);

    if (!Array.isArray(items)) {
        return null;
    }

    const songs: SongSnapshot[] = [];
    const seen = new Set<string>();

    for (const item of items) {
        const track = asRecord(asRecord(item).track);
        const id = isString(track.uri)
            ? /^spotify:track:([A-Za-z0-9]{22})$/.exec(track.uri)?.[1]
            : undefined;

        if (
            id == null ||
            seen.has(id) ||
            !isString(track.name) ||
            isEmpty(track.name.trim()) ||
            track.name.length > MAX_DISPLAY_NAME_LENGTH
        ) {
            continue;
        }

        const count =
            isString(track.playcount) && /^\d+$/.test(track.playcount)
                ? Number(track.playcount)
                : track.playcount;

        songs.push({
            listenCount: nullableCount(count),
            name: track.name.trim(),
            spotifyId: id,
        });
        seen.add(id);
    }

    return songs;
};

const asRecord = (value: unknown): Record<string, unknown> =>
    value != null && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : {};

const nullableCount = (value: unknown): null | number =>
    isNumber(value) && Number.isSafeInteger(value) && value >= 0 ? value : null;

export { ARTIST_PAGE_SOURCE, MAX_ARTIST_PAGE_BYTES, parseArtistPage };
export type { ArtistPage };
