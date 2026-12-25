import { describe, expect, it } from "vitest";
import { SpotifyUtils } from "./spotify-utils.js";

const ID = "6lcwlkAjBPSKnFBZjjZFJs";

describe("SpotifyUtils", () => {
    it.each([
        `https://open.spotify.com/artist/${ID}`,
        `https://open.spotify.com/artist/${ID}/?si=example#fragment`,
        `https://open.spotify.com/intl-de/artist/${ID}?si=example`,
        `  spotify:artist:${ID} `,
    ])("reads the ID from %j", (link) => {
        expect(SpotifyUtils.parseArtistLink(link)).toBe(ID);
    });

    it.each([
        "Alex G",
        ID,
        `https://open.spotify.com/album/${ID}`,
        `https://open.spotify.com/artist/${ID}extra`,
        `https://open.spotify.com.example.com/artist/${ID}`,
        `https://example.com/?u=https://open.spotify.com/artist/${ID}`,
    ])("ignores %j", (text) => {
        expect(SpotifyUtils.parseArtistLink(text)).toBeUndefined();
    });
});
