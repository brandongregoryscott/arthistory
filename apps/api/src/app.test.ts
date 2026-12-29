import type { Registry } from "@prometheus-io/client";
import type { Express } from "express";
import type * as rateLimitModule from "express-rate-limit";
import { readFileSync } from "node:fs";
import { request } from "node:http";
import { resolve } from "node:path";
import { deflateSync, gzipSync } from "node:zlib";
import {
    afterAll,
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    test,
    vi,
} from "vitest";
import type { FakeRecord } from "../test/fake-pocketbase";
import type { TestApi } from "../test/test-api";
import type * as rateLimitersModule from "./utilities/rate-limiters";
import { FakePocketbase } from "../test/fake-pocketbase";
import { startTestApi } from "../test/test-api";

// Keep the real limiter and store, lowering the quota only in rate-limit cases.
const generalQuota = vi.hoisted(() => ({ max: 1000 }));

vi.mock("express-rate-limit", async (importOriginal) => {
    const actual = await importOriginal<typeof rateLimitModule>();

    return {
        ...actual,
        default: (options: Parameters<typeof actual.default>[0]) =>
            actual.default({
                ...options,
                max:
                    options?.max === 1000
                        ? () => generalQuota.max
                        : options?.max,
            }),
    };
});

const pocketbase = new FakePocketbase();

const readSpotifyPage = vi.fn<() => Promise<Response>>();

let api: TestApi;

let app: Express;

let rateLimiters: typeof rateLimitersModule.rateLimiters;

let origin: string;

let metricsOrigin: string;

let registry: Registry;

const CLIENT = "198.51.100.10";

const OTHER_CLIENT = "198.51.100.11";

const DUSTER = "5AyEXCtu3xnnsTGCo4RVZh";

const SNAPSHOTS = "1111111111111111111111";

/** The artist in the page fixture, who isn't stored to begin with. */
const ALEX_G = "6lcwlkAjBPSKnFBZjjZFJs";

/** Duster's old ID, from before Spotify merged them. */
const OLD_DUSTER = "0DusterDusterDuster000";

const WEB_URL = "https://web.example.com";

const SHELL =
    "<head><!-- share --><title>arthistory</title><!-- /share --></head>";

const ARTIST_PAGE = readFileSync(
    resolve(__dirname, "artists/fixtures/artist.html"),
    "utf8"
);

const ARTIST_RECORDS: FakeRecord[] = [
    {
        aliases: ["Dust"],
        displayName: "Duster",
        hasHistory: true,
        id: "000000000000001",
        nextAttemptAt: "2027-01-01 00:00:00.000Z",
        prioritized: false,
        slug: "duster",
        spotifyId: DUSTER,
        syncEnabled: true,
    },
    {
        aliases: [],
        displayName: "Snapshots",
        id: "000000000000002",
        nextAttemptAt: "",
        prioritized: false,
        slug: "snapshots",
        spotifyId: SNAPSHOTS,
        syncEnabled: false,
    },
    {
        aliases: [],
        displayName: "Former name",
        id: "000000000000003",
        mergedIntoId: DUSTER,
        nextAttemptAt: "",
        prioritized: false,
        slug: "former-name",
        spotifyId: OLD_DUSTER,
        syncEnabled: false,
    },
];

const SNAPSHOT_RECORDS: FakeRecord[] = [1000, 1100].map((followers, week) => ({
    artist: "000000000000001",
    capturedAt: `2026-01-${String(7 + week * 7).padStart(2, "0")}T12:00:00.000Z`,
    followers,
    id: String(week + 1).padStart(15, "0"),
    monthlyListeners: -1,
    popularity: -1,
    weekStart: `2026-01-${String(5 + week * 7).padStart(2, "0")}T00:00:00.000Z`,
}));

const SONG_SNAPSHOT_RECORDS: FakeRecord[] = [
    {
        artist: "000000000000001",
        capturedAt: "2026-01-07T12:00:00.000Z",
        expand: { song: { spotifyId: "2222222222222222222222" } },
        id: "000000000000001",
        listenCount: 5000,
        name: "Inside Out",
        song: "000000000000009",
        weekStart: "2026-01-05T00:00:00.000Z",
    },
];

const headers = (ip = CLIENT, prefix = "203.0.113.1") => ({
    "X-Forwarded-For": `${prefix}, ${ip}`,
});

const getHome = async (ip?: string, prefix?: string) =>
    fetch(`${origin}/home`, { headers: headers(ip, prefix) });

/** Checks that the quota of two ran out on the third request. */
const expectBlocked = (...responses: Response[]) =>
    expect(responses.map((response) => response.status)).toEqual([
        200, 200, 429,
    ]);

const htmlResponse = (html: string) =>
    new Response(html, { headers: { "Content-Type": "text/html" } });

const get = async (path: string) => {
    const response = await fetch(`${origin}${path}`);

    return { body: (await response.json()) as unknown, response };
};

describe("app", () => {
    beforeAll(async () => {
        const realFetch = globalThis.fetch;

        // Only Pocketbase and the app itself are real servers here.
        vi.stubGlobal(
            "fetch",
            async (input: string | URL, options?: RequestInit) => {
                const { hostname } = new URL(input);

                if (hostname === "open.spotify.com") {
                    return readSpotifyPage();
                }

                return hostname === new URL(WEB_URL).hostname
                    ? new Response(SHELL)
                    : realFetch(input, options);
            }
        );

        await pocketbase.start();
        pocketbase.seed("artists", ARTIST_RECORDS);
        pocketbase.seed("snapshots", SNAPSHOT_RECORDS);
        pocketbase.seed("song_snapshots", SONG_SNAPSHOT_RECORDS);
        // Syncing is off, so the job never reads a page here.
        pocketbase.seed("sync_settings", [
            { enabled: false, id: "000000000000001" },
        ]);
        pocketbase.seed("sync_state", [
            { cooldownUntil: "", id: "000000000000001" },
        ]);

        vi.stubEnv("POCKETBASE_URL", pocketbase.origin);
        vi.stubEnv("POCKETBASE_SUPERUSER_EMAIL", "owner@example.com");
        vi.stubEnv("POCKETBASE_SUPERUSER_PASSWORD", "test-password");
        vi.stubEnv("TRUST_PROXY_HOPS", "0");
        vi.stubEnv("WEB_URL", WEB_URL);

        api = await startTestApi();
        ({ app, metricsOrigin, origin, registry } = api);
        ({ rateLimiters } = await import("./utilities/rate-limiters.js"));
    });

    afterAll(async () => {
        await api.stop();
        await pocketbase.stop();
        vi.unstubAllGlobals();
        vi.unstubAllEnvs();
    });

    beforeEach(() => {
        registry.resetMetrics();

        for (const ip of [CLIENT, OTHER_CLIENT, "127.0.0.1"]) {
            rateLimiters.read.resetKey(ip);
            rateLimiters.request.resetKey(ip);
        }
    });

    test("health returns the shared contract", async () => {
        const response = await fetch(`${origin}/health`);

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ ok: true });
    });

    test("lists artists by ID", async () => {
        const { body, response } = await get(
            `/artists?ids=${DUSTER},${ALEX_G}`
        );

        expect(response.status).toBe(200);
        expect(body).toEqual({
            data: {
                [DUSTER]: expect.objectContaining({
                    id: DUSTER,
                    isTracked: true,
                    name: "Duster",
                    slug: "duster",
                    syncEnabled: true,
                }),
            },
            error: null,
        });
        expect(await get("/artists?ids=")).toMatchObject({
            body: { data: {}, error: null },
        });
    });

    test("searches names loosely, and reports history separately from syncing", async () => {
        const { body } = await get("/artists/search?name=Dustr");

        expect(body).toEqual({
            data: [expect.objectContaining({ id: DUSTER, isTracked: true })],
            error: null,
        });
        expect((await get("/artists/search?name=snapshots")).body).toEqual({
            data: [
                expect.objectContaining({ id: SNAPSHOTS, isTracked: false }),
            ],
            error: null,
        });
    });

    test("finds artists by slug, even one that looks like another route", async () => {
        expect((await get("/artists/slugs/duster")).body).toMatchObject({
            data: { id: DUSTER },
            error: null,
        });
        expect((await get("/artists/slugs/snapshots")).body).toMatchObject({
            data: { id: SNAPSHOTS },
            error: null,
        });

        const { body, response } = await get("/artists/slugs/nobody");

        expect(response.status).toBe(404);
        expect(body).toEqual({
            data: null,
            error: {
                message: "No artist has this link.",
                name: "ERROR_NOT_FOUND",
            },
        });
    });

    test("returns follower history monthly unless asked for another resolution", async () => {
        const monthly = await get(`/artists/${DUSTER}/snapshots`);
        const weekly = await get(
            `/artists/${DUSTER}/snapshots?resolution=weekly`
        );

        expect(monthly.body).toEqual({
            data: [
                {
                    capturedAt: "2026-01-14T12:00:00.000Z",
                    followers: 1100,
                    id: DUSTER,
                    monthlyListeners: null,
                    popularity: null,
                    timestamp: "2026-01-01T00:00:00.000Z",
                },
            ],
            error: null,
        });
        expect(weekly.body).toMatchObject({
            data: [{ followers: 1000 }, { followers: 1100 }],
        });
    });

    test("returns song history", async () => {
        expect((await get(`/artists/${DUSTER}/songs/snapshots`)).body).toEqual({
            data: [
                {
                    capturedAt: "2026-01-07T12:00:00.000Z",
                    listenCount: 5000,
                    name: "Inside Out",
                    spotifyId: "2222222222222222222222",
                    timestamp: "2026-01-05T00:00:00.000Z",
                },
            ],
            error: null,
        });
    });

    test("answers for the artist a merged one is now part of", async () => {
        for (const path of ["/snapshots", "/songs/snapshots"]) {
            expect((await get(`/artists/${OLD_DUSTER}${path}`)).body).toEqual(
                (await get(`/artists/${DUSTER}${path}`)).body
            );
        }

        expect((await get(`/artists?ids=${OLD_DUSTER}`)).body).toMatchObject({
            data: { [OLD_DUSTER]: { id: DUSTER } },
        });
        expect((await get("/artists/slugs/former-name")).body).toMatchObject({
            data: { id: DUSTER },
        });
    });

    test("returns the home page's artists", async () => {
        expect((await get("/home")).body).toEqual({
            data: { featured: null, shelves: [] },
            error: null,
        });
    });

    test.each([
        "/artists",
        "/artists?ids=bad-id",
        `/artists?ids=${DUSTER}&ids=${SNAPSHOTS}`,
        `/artists?ids=${Array.from({ length: 51 }, (_item, number) => String(number).padStart(22, "0")).join(",")}`,
        "/artists/search",
        "/artists/search?name=a&name=b",
        `/artists/search?name=${"x".repeat(101)}`,
        "/artists/bad-id/snapshots",
        `/artists/${DUSTER}/snapshots?resolution=hourly`,
        "/artists/bad-id/songs/snapshots",
        "/share/artists/bad-id/preview.png",
    ])("rejects invalid input to %s", async (path) => {
        const { body, response } = await get(path);

        expect(response.status).toBe(400);
        expect(body).toMatchObject({
            data: null,
            error: { name: "ERROR_VALIDATION" },
        });
    });

    test("hides why Pocketbase failed", async () => {
        pocketbase.failOn("snapshots");

        try {
            const { body, response } = await get(
                `/artists/${DUSTER}/snapshots`
            );

            expect(response.status).toBe(500);
            expect(body).toEqual({
                data: null,
                error: {
                    message: "An unhandled error occurred.",
                    name: "ERROR_UNHANDLED",
                },
            });
        } finally {
            pocketbase.failOn();
        }
    });

    describe("requesting artists", () => {
        const requestArtist = async (id: string) => {
            const response = await fetch(`${origin}/artists/${id}/request`, {
                method: "POST",
            });

            return { body: (await response.json()) as unknown, response };
        };

        test("leaves a stored artist alone when Spotify returns someone else's page", async () => {
            readSpotifyPage.mockResolvedValueOnce(htmlResponse(ARTIST_PAGE));

            expect((await requestArtist(SNAPSHOTS)).response.status).toBe(500);
            expect(pocketbase.find("artists", "000000000000002")).toMatchObject(
                {
                    syncEnabled: false,
                }
            );
        });

        test("adds a new artist and shows them right away", async () => {
            readSpotifyPage.mockResolvedValueOnce(htmlResponse(ARTIST_PAGE));

            const { body, response } = await requestArtist(ALEX_G);

            expect(response.status).toBe(200);
            expect(body).toEqual({
                data: expect.objectContaining({
                    id: ALEX_G,
                    isTracked: false,
                    name: "Alex G",
                    syncEnabled: true,
                }),
                error: null,
            });
            expect((await get(`/artists?ids=${ALEX_G}`)).body).toMatchObject({
                data: { [ALEX_G]: { name: "Alex G" } },
            });
        });

        test("explains when Spotify doesn't have the artist", async () => {
            readSpotifyPage.mockResolvedValueOnce(
                new Response(null, { status: 404 })
            );

            const { body, response } = await requestArtist("3".repeat(22));

            expect(response.status).toBe(404);
            expect(body).toEqual({
                data: null,
                error: {
                    message: "Spotify doesn't have this artist.",
                    name: "ERROR_NOT_FOUND",
                },
            });
        });

        test("rejects an invalid ID before contacting Spotify", async () => {
            readSpotifyPage.mockClear();

            const { response } = await requestArtist("bad-id");

            expect(response.status).toBe(400);
            expect(readSpotifyPage).not.toHaveBeenCalled();
        });
    });

    describe("sharing", () => {
        test("describes a tracked artist, and leaves other pages to the web app", async () => {
            const page = await fetch(`${origin}/share/artists/duster`);
            const other = await fetch(`${origin}/share/artists/nobody`);

            expect(page.status).toBe(200);
            expect(page.headers.get("Content-Type")).toContain("text/html");
            expect(page.headers.get("Cache-Control")).toBe("no-cache");
            expect(await page.text()).toContain(
                "<title>Duster · arthistory</title>"
            );
            expect(other.status).toBe(200);
            expect(await other.text()).toBe(SHELL);
        });

        test("draws a tracked artist's card", async () => {
            const image = await fetch(
                `${origin}/share/artists/${DUSTER}/preview.png`
            );
            const bytes = Buffer.from(await image.arrayBuffer());

            expect(image.status).toBe(200);
            expect(image.headers.get("Content-Type")).toBe("image/png");
            expect(image.headers.get("Cache-Control")).toBe(
                "public, max-age=86400"
            );
            expect(bytes.subarray(1, 4).toString()).toBe("PNG");

            const missing = await get(
                `/share/artists/${"4".repeat(22)}/preview.png`
            );

            expect(missing.response.status).toBe(404);
            expect(missing.body).toMatchObject({
                data: null,
                error: { message: "This artist isn't tracked." },
            });
        });

        test("stays outside the read limit, since the web host's addresses are shared", async () => {
            const { response } = await get(
                `/share/artists/${"4".repeat(22)}/preview.png`
            );

            expect(response.headers.get("RateLimit-Limit")).toBeNull();
        });
    });

    test("removed routes return 404", async () => {
        for (const path of [
            "/healthcheck",
            "/meta/latest",
            "/artists/snapshots",
            "/v1/artists",
        ]) {
            expect((await fetch(`${origin}${path}`)).status).toBe(404);
        }
    });

    test("private listener exports runtime metrics while public /metrics stays unavailable", async () => {
        const publicResponse = await fetch(`${origin}/metrics`);
        const privateResponse = await fetch(`${metricsOrigin}/metrics`);
        const text = await privateResponse.text();

        expect(publicResponse.status).toBe(404);
        expect(privateResponse.status).toBe(200);
        expect(text).toContain("process_resident_memory_bytes");
        expect(text).toContain('route="__unmatched__",status_code="404"');
    });

    test("records the real controller route template without artist IDs or query strings", async () => {
        const response = await fetch(
            `${origin}/artists/${DUSTER}/snapshots?token=private-query`
        );
        const text = await registry.metrics();

        expect(response.status).toBe(200);
        expect(text).toContain(
            'route="/artists/:id/snapshots",status_code="200"'
        );
        expect(text).not.toContain(DUSTER);
        expect(text).not.toContain("private-query");
    });

    test("accepts compressed JSON without changing routing", async () => {
        const response = await fetch(`${origin}/__parser_probe__`, {
            body: new Uint8Array(gzipSync('{"name":"parser-probe"}')),
            headers: {
                "Content-Encoding": "gzip",
                "Content-Type": "application/json",
            },
            method: "POST",
        });

        expect(response.status).toBe(404);
    });

    test("finishes a compressed request before delayed trailing bytes without losing the listener", async () => {
        const first = Buffer.concat([
            new Uint8Array(deflateSync('{"name":"parser-probe"}')),
            new Uint8Array([0]),
        ]);
        const trailing = Buffer.alloc(1024);
        const status = await new Promise<number | undefined>(
            (resolveStatus, reject) => {
                const client = request(
                    `${origin}/health`,
                    {
                        headers: {
                            "Content-Encoding": "deflate",
                            "Content-Length": first.length + trailing.length,
                            "Content-Type": "application/json",
                        },
                        method: "GET",
                    },
                    (response) => {
                        // Send the remaining bytes only after the parser has handed off.
                        client.end(trailing);
                        response.resume();
                        response.once("error", reject);

                        response.once("end", () =>
                            resolveStatus(response.statusCode)
                        );
                    }
                );

                client.once("error", reject);

                client.setTimeout(2000, () =>
                    client.destroy(new Error("Parser did not finish"))
                );

                client.write(first);
            }
        );
        const next = await fetch(`${origin}/__parser_probe__`);

        expect(status).toBe(200);
        expect(next.status).toBe(404);
    });

    test("rejects malformed JSON before routing", async () => {
        const response = await fetch(`${origin}/__parser_probe__`, {
            body: "{",
            headers: { "Content-Type": "application/json" },
            method: "POST",
        });

        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({
            data: null,
            error: {
                message: "An unhandled error occurred.",
                name: "ERROR_UNHANDLED",
            },
        });
    });

    describe("rate limiting", () => {
        beforeEach(() => {
            generalQuota.max = 2;
            app.set("trust proxy", 1);
        });

        afterEach(() => {
            generalQuota.max = 1000;
            app.set("trust proxy", 0);
        });

        test("ignores forged forwarding headers when running without a proxy", async () => {
            app.set("trust proxy", 0);

            try {
                const first = await getHome(CLIENT);
                const second = await getHome(OTHER_CLIENT);
                const blocked = await getHome("198.51.100.12");

                expectBlocked(first, second, blocked);
            } finally {
                app.set("trust proxy", 1);
            }
        });

        test("limits successful reads and preserves the 429 response contract", async () => {
            const first = await getHome();
            const second = await getHome();
            const blocked = await getHome();
            const payload = await blocked.json();

            expectBlocked(first, second, blocked);
            expect(blocked.headers.get("Retry-After")).not.toBeNull();
            expect(blocked.headers.get("RateLimit-Remaining")).toBe("0");
            expect(payload).toMatchObject({
                data: null,
                error: { name: "ERROR_RATE_LIMIT" },
            });
        });

        test("uses only the nearest forwarded client and keeps clients independent", async () => {
            const first = await getHome(CLIENT, "203.0.113.1");
            const second = await getHome(CLIENT, "203.0.113.2");
            const blocked = await getHome(CLIENT, "203.0.113.3");
            const independent = await getHome(OTHER_CLIENT);

            expect(app.get("trust proxy")).toBe(1);
            expectBlocked(first, second, blocked);
            expect(independent.status).toBe(200);
        });

        test("limits artist requests to 30 an hour without blocking reads", async () => {
            generalQuota.max = 1000;

            const send = async (ip = CLIENT) =>
                fetch(`${origin}/artists/${DUSTER}/request`, {
                    headers: headers(ip),
                    method: "POST",
                });

            for (let attempt = 0; attempt < 30; attempt += 1) {
                expect((await send()).status).toBe(200);
            }

            const blocked = await send();
            const read = await getHome();

            expect(blocked.status).toBe(429);
            expect(await blocked.json()).toMatchObject({
                error: { name: "ERROR_RATE_LIMIT" },
            });
            expect(read.status).toBe(200);
            expect((await send(OTHER_CLIENT)).status).toBe(200);
        });

        test("keeps health checks and CORS preflights outside the quota", async () => {
            for (let attempt = 0; attempt < 3; attempt += 1) {
                const health = await fetch(`${origin}/health`, {
                    headers: headers(),
                });

                expect(health.status).toBe(200);
                expect(health.headers.get("RateLimit-Limit")).toBeNull();
            }

            const first = await getHome();
            const second = await getHome();
            const blocked = await getHome();
            const healthy = await fetch(`${origin}/health`, {
                headers: headers(),
            });
            const preflight = await fetch(`${origin}/home`, {
                headers: {
                    ...headers(),
                    "Access-Control-Request-Method": "GET",
                    Origin: "https://example.com",
                },
                method: "OPTIONS",
            });

            expectBlocked(first, second, blocked);
            expect(healthy.status).toBe(200);
            expect(preflight.status).toBe(204);
        });

        test("counts writes in the general request quota", async () => {
            const first = await fetch(`${origin}/artists/${DUSTER}/request`, {
                headers: headers(),
                method: "POST",
            });
            const second = await fetch(`${origin}/artists/${DUSTER}/request`, {
                headers: headers(),
                method: "POST",
            });
            const blocked = await getHome();

            expectBlocked(first, second, blocked);
        });
    });
});
