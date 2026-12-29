import { afterEach, describe, expect, it, vi } from "vitest";
import type { ArtistPage } from "../artists/parse-artist-page";
import type { SyncArtist, SyncMode } from "./artist-sync-store";
import { TestUtils } from "../../test/test-utils";
import { PocketbaseClient } from "../storage/pocketbase-client";
import { ArtistSyncStore } from "./artist-sync-store";

type Rows = Record<string, Record<string, unknown>[]>;

type Write = { body?: Record<string, unknown>; method: string; url: string };

/** A Wednesday. */
const NOW = Date.UTC(2026, 10, 18, 12);

const ARTIST: SyncArtist = {
    displayName: "Alex G",
    id: "artist000000001",
    metadataNextAttemptAt: "2026-11-15 00:00:00.000Z",
    metadataSource: "spotify-public-page",
    nextAttemptAt: "2026-11-16 00:00:00.000Z",
    spotifyId: "6lcwlkAjBPSKnFBZjjZFJs",
    syncEnabled: true,
};

const SARAH = {
    listenCount: 123,
    name: "Sarah",
    spotifyId: "4HuiEuJ7ZW8jewUuZBg6sk",
};

const PAGE = {
    displayName: "(Sandy) Alex G",
    metrics: { followers: 10, monthlyListeners: null, popularity: null },
    songs: [SARAH],
    spotifyId: ARTIST.spotifyId,
};

const READING = {
    artist: ARTIST.id,
    capturedAt: "2026-11-18T12:00:00.000Z",
    source: "spotify-public-page",
    weekStart: "2026-11-16T00:00:00.000Z",
};

const setup = (rows: Rows = {}) => {
    const reads: URL[] = [];
    const writes: Write[] = [];

    TestUtils.stubPocketbase((url, options) => {
        const { pathname } = new URL(url);

        if (pathname === "/api/batch") {
            const payload = (options.body as FormData).get("@jsonPayload");

            writes.push(...JSON.parse(String(payload)).requests);

            return Response.json([]);
        }

        if (options.method !== "GET") {
            writes.push({
                body: JSON.parse(String(options.body)),
                method: String(options.method),
                url: pathname,
            });

            return Response.json({});
        }

        reads.push(new URL(url));

        return Response.json({
            items: rows[pathname.split("/")[3] ?? ""] ?? [],
        });
    });

    return {
        reads,
        store: new ArtistSyncStore(
            new PocketbaseClient(TestUtils.POCKETBASE_CONFIG)
        ),
        writes,
    };
};

const save = async (
    rows: Rows,
    artist: Partial<SyncArtist> = {},
    mode: SyncMode = "snapshots",
    page: Partial<ArtistPage> = {}
) => {
    const { store, writes } = setup(rows);

    await store.savePage({
        artist: { ...ARTIST, ...artist },
        capturedAt: NOW,
        mode,
        page: { ...PAGE, ...page },
    });

    return writes;
};

describe("ArtistSyncStore", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("saves an artist's first week in one batch", async () => {
        const [snapshot, song, songSnapshot, artist, ...others] = await save(
            {}
        );

        expect(others).toEqual([]);
        expect(snapshot).toMatchObject({
            body: {
                ...READING,
                followers: 10,
                monthlyListeners: -1,
                popularity: -1,
            },
            method: "POST",
            url: "/api/collections/snapshots/records",
        });
        expect(song).toMatchObject({
            body: {
                id: expect.stringMatching(/^[a-z0-9]{15}$/),
                name: "Sarah",
                spotifyId: SARAH.spotifyId,
            },
            method: "POST",
            url: "/api/collections/songs/records",
        });
        expect(songSnapshot).toMatchObject({
            body: {
                ...READING,
                listenCount: 123,
                name: "Sarah",
                song: song?.body?.id,
            },
            method: "POST",
            url: "/api/collections/song_snapshots/records",
        });
        expect(artist).toMatchObject({
            body: {
                displayName: "(Sandy) Alex G",
                lastSuccessAt: "2026-11-18T12:00:00.000Z",
                mergedIntoId: "",
                metadataUpdatedAt: "2026-11-18T12:00:00.000Z",
                nextAttemptAt: "2026-11-23T00:00:00.000Z",
                prioritized: false,
            },
            method: "PATCH",
            url: `/api/collections/artists/records/${ARTIST.id}`,
        });
    });

    it("replaces what was already saved this week and reuses known songs", async () => {
        const writes = await save({
            snapshots: [{ id: "snapshot0000001" }],
            song_snapshots: [{ id: "reading00000001" }],
            songs: [
                {
                    id: "song00000000001",
                    name: "Old name",
                    spotifyId: SARAH.spotifyId,
                },
            ],
        });

        expect(writes.map(({ method, url }) => `${method} ${url}`)).toEqual([
            "PATCH /api/collections/snapshots/records/snapshot0000001",
            "DELETE /api/collections/song_snapshots/records/reading00000001",
            "PATCH /api/collections/songs/records/song00000000001",
            "POST /api/collections/song_snapshots/records",
            `PATCH /api/collections/artists/records/${ARTIST.id}`,
        ]);
        expect(writes[3]?.body?.song).toBe("song00000000001");
    });

    it("keeps names the owner set", async () => {
        const writes = await save({}, { metadataSource: "owner" });

        expect(writes.at(-1)?.body).not.toHaveProperty("displayName");
        expect(writes.at(-1)?.body).not.toHaveProperty("metadataSource");
    });

    it("saves only the name when that's all an artist needs", async () => {
        const writes = await save(
            {},
            { displayName: "", metadataSource: "" },
            "names"
        );

        expect(writes).toEqual([
            {
                body: {
                    displayName: "(Sandy) Alex G",
                    mergedIntoId: "",
                    metadataNextAttemptAt: "",
                    metadataSource: "spotify-public-page",
                    metadataUpdatedAt: "2026-11-18T12:00:00.000Z",
                },
                method: "PATCH",
                url: `/api/collections/artists/records/${ARTIST.id}`,
            },
        ]);
    });

    it.each(["names", "snapshots"] as const)(
        "saves who a merged artist is now part of, for %s",
        async (mode) => {
            const mergedIntoId = "5AyEXCtu3xnnsTGCo4RVZh";
            const writes = await save({}, { metadataSource: "owner" }, mode, {
                mergedIntoId,
            });

            expect(writes.at(-1)?.body).toMatchObject({ mergedIntoId });
        }
    );

    it.each([
        { isCurrentSynced: false, isSynced: true, turnsOn: true },
        { isCurrentSynced: true, isSynced: true, turnsOn: false },
        { isCurrentSynced: false, isSynced: false, turnsOn: false },
    ])(
        "hands weekly updates to the stored artist a merged one is now part of: %j",
        async (testCase) => {
            const { isCurrentSynced, isSynced, turnsOn } = testCase;
            const current = {
                ...ARTIST,
                id: "artist000000002",
                spotifyId: "5AyEXCtu3xnnsTGCo4RVZh",
                syncEnabled: isCurrentSynced,
            };
            const [old, ...others] = await save(
                { artists: [current] },
                { syncEnabled: isSynced },
                isSynced ? "snapshots" : "names",
                { mergedIntoId: current.spotifyId }
            );

            // No snapshot or songs are saved for either.
            expect(old).toMatchObject({
                body: { mergedIntoId: current.spotifyId, syncEnabled: false },
                method: "PATCH",
                url: `/api/collections/artists/records/${ARTIST.id}`,
            });
            expect(others).toEqual(
                turnsOn
                    ? [
                          expect.objectContaining({
                              body: { nextAttemptAt: "", syncEnabled: true },
                              method: "PATCH",
                              url: `/api/collections/artists/records/${current.id}`,
                          }),
                      ]
                    : []
            );
        }
    );

    it.each([
        { field: "nextAttemptAt", mode: "snapshots" },
        { field: "metadataNextAttemptAt", mode: "names" },
    ] as const)(
        "puts back the $field it reserved for $mode",
        async (testCase) => {
            const { field, mode } = testCase;
            const { store, writes } = setup();

            await store.reserve({ artist: ARTIST, mode, now: NOW });
            await store.release(ARTIST, mode);

            expect(writes.map((write) => write.body?.[field])).toEqual([
                "2026-11-19T12:00:00.000Z",
                ARTIST[field],
            ]);
        }
    );

    it("asks for the artists visitors requested first", async () => {
        const { reads, store } = setup({ artists: [ARTIST] });

        expect(await store.findDue("snapshots", NOW)).toEqual(ARTIST);
        expect(reads[0]?.searchParams.get("sort")).toBe(
            "-prioritized,nextAttemptAt,id"
        );
        expect(reads[0]?.searchParams.get("filter")).toContain(
            "2026-11-18 12:00:00.000Z"
        );
    });

    it("reads the settings and any pause", async () => {
        const { store } = setup({
            sync_settings: [
                {
                    enabled: true,
                    namesBackfillEnabled: false,
                    requestIntervalSeconds: 3,
                    requestTimeoutSeconds: 20,
                },
            ],
            sync_state: [
                { cooldownUntil: "2026-11-18 13:00:00.000Z", id: "state" },
            ],
        });

        expect(await store.getPolicy()).toEqual({
            cooldownUntil: Date.UTC(2026, 10, 18, 13),
            enabledModes: ["snapshots"],
            intervalMs: 3000,
            timeoutMs: 20000,
        });
    });
});
