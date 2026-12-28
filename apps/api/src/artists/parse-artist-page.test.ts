import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parseArtistPage } from "./parse-artist-page";

const ID = "6lcwlkAjBPSKnFBZjjZFJs";

const OTHER_ID = "5AyEXCtu3xnnsTGCo4RVZh";

const FIXTURE = readFileSync(
    resolve(__dirname, "fixtures/artist.html"),
    "utf8"
);

const htmlFor = (artist: unknown) =>
    `<script type='text/plain' id='initialState'>${Buffer.from(JSON.stringify({ entities: { items: { [`spotify:artist:${ID}`]: artist } } })).toString("base64")}</script>`;

const artist = (stats: unknown = {}) => ({
    profile: { name: "東京事変 & Sigur Rós" },
    stats,
    uri: `spotify:artist:${ID}`,
});

describe("parseArtistPage", () => {
    it("extracts the name and exact nullable metrics from the sanitized page fixture", () => {
        const result = parseArtistPage(FIXTURE, ID);

        expect(result).toMatchObject({
            displayName: "Alex G",
            metrics: {
                followers: 4550328,
                monthlyListeners: 9137860,
                popularity: null,
            },
            spotifyId: ID,
        });
        expect(() => parseArtistPage(FIXTURE, OTHER_ID)).toThrow("identity");
    });

    it.each([
        {},
        { followers: null },
        { followers: "10", monthlyListeners: -1 },
        { followers: 0.5, monthlyListeners: Number.MAX_SAFE_INTEGER + 1 },
    ])("preserves unavailable or invalid counts as null for %j", (stats) => {
        const result = parseArtistPage(htmlFor(artist(stats)), ID);

        expect(result.metrics).toEqual({
            followers: null,
            monthlyListeners: null,
            popularity: null,
        });
        expect(result.displayName).toBe("東京事変 & Sigur Rós");
    });

    it("keeps measured zero distinct from unavailable counts", () => {
        const result = parseArtistPage(
            htmlFor(artist({ followers: 0, monthlyListeners: 0 })),
            ID
        );

        expect(result.metrics).toEqual({
            followers: 0,
            monthlyListeners: 0,
            popularity: null,
        });
    });

    it.each([
        "<html>Sign in</html>",
        "<script data-id='initialState'>e30=</script>",
        "<script id='initialState'></script>",
        "<script id='initialState'>bm90LWpzb24=</script>",
        htmlFor({ ...artist(), profile: { name: "" } }),
        htmlFor({ ...artist(), profile: { name: "x".repeat(501) } }),
        htmlFor({ ...artist(), uri: undefined }),
        htmlFor({ ...artist(), uri: `spotify:track:${OTHER_ID}` }),
    ])(
        "rejects incomplete, challenge or unidentified state without leaking page data",
        (html) => {
            expect(() => parseArtistPage(html, ID)).toThrow();
            expect(() => parseArtistPage(html, ID)).toThrow(/^Artist page /);
        }
    );

    it("accepts an artist Spotify merged into another, and says which", () => {
        const page = parseArtistPage(
            htmlFor({ ...artist(), uri: `spotify:artist:${OTHER_ID}` }),
            ID
        );

        expect(page).toMatchObject({
            displayName: "東京事変 & Sigur Rós",
            mergedIntoId: OTHER_ID,
            spotifyId: ID,
        });
        expect(parseArtistPage(FIXTURE, ID).mergedIntoId).toBeUndefined();
    });

    it("reads embedded songs", () => {
        const page = parseArtistPage(FIXTURE, ID);

        expect(page.songs).toEqual([
            {
                listenCount: 436678602,
                name: "Sarah",
                spotifyId: "4HuiEuJ7ZW8jewUuZBg6sk",
            },
            {
                listenCount: 0,
                name: "東京 & Sigur Rós",
                spotifyId: "35UO6dWrEPLmeSVXtAysS4",
            },
        ]);
    });

    it("distinguishes missing and empty embedded song lists", () => {
        expect(parseArtistPage(htmlFor(artist()), ID).songs).toBeNull();
        expect(
            parseArtistPage(
                htmlFor({
                    ...artist(),
                    discography: { topTracks: { items: [] } },
                }),
                ID
            ).songs
        ).toEqual([]);
    });

    it("skips invalid identities and names, deduplicates by ID and preserves unavailable counts", () => {
        const track = {
            name: "Same name",
            playcount: "-1",
            uri: `spotify:track:${OTHER_ID}`,
        };
        const tracks = [
            track,
            { ...track, playcount: "100" },
            {
                ...track,
                playcount: "9007199254740992",
                uri: `spotify:track:${ID}`,
            },
            { ...track, uri: "https://example.com/track" },
            { ...track, name: " " },
            null,
        ];
        const page = parseArtistPage(
            htmlFor({
                ...artist(),
                discography: {
                    topTracks: {
                        items: tracks.map((track) => ({ track })),
                    },
                },
            }),
            ID
        );

        expect(page.songs).toEqual([
            { listenCount: null, name: "Same name", spotifyId: OTHER_ID },
            { listenCount: null, name: "Same name", spotifyId: ID },
        ]);
    });
});
