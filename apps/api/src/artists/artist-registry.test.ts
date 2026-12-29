import { afterEach, describe, expect, it, vi } from "vitest";
import { TestUtils } from "../../test/test-utils";
import { PocketbaseClient } from "../storage/pocketbase-client";
import { ArtistRegistry } from "./artist-registry";

const ID = "6lcwlkAjBPSKnFBZjjZFJs";

const PAGE = {
    displayName: "Alex G",
    metrics: {
        followers: null,
        monthlyListeners: null,
        popularity: null,
    },
    songs: null,
    spotifyId: ID,
};

describe("ArtistRegistry", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("validates a public page then creates a disabled artist and preserves existing owner data on rerun", async () => {
        let stored: Record<string, unknown> | undefined;
        const fetch = TestUtils.stubPocketbase((url, options) => {
            if (options.method === "POST") {
                stored = {
                    id: "111111111111111",
                    ...JSON.parse(String(options.body)),
                };

                return Response.json(stored);
            }

            return Response.json({
                items: stored == null ? [] : [stored],
                page: 1,
                perPage: 1,
                totalItems: -1,
                totalPages: -1,
            });
        });

        const pages = {
            read: vi.fn(async () => PAGE),
        };
        const registry = new ArtistRegistry({
            client: new PocketbaseClient(TestUtils.POCKETBASE_CONFIG),
            pages,
        });

        const result = await registry.add(
            `https://open.spotify.com/artist/${ID}`
        );

        expect(result).toMatchObject({
            displayName: "Alex G",
            metadataSource: "spotify-public-page",
            spotifyId: ID,
            syncEnabled: false,
        });
        stored = {
            ...stored,
            displayName: "Owner name",
            syncEnabled: true,
        };

        const repeated = await registry.add(ID);

        expect(repeated).toMatchObject({
            displayName: "Owner name",
            syncEnabled: true,
        });
        expect(pages.read).toHaveBeenCalledOnce();
        expect(
            fetch.mock.calls.filter((call) => {
                const [, options] = call;

                return (
                    options.method === "POST" &&
                    !String(options.body).includes("identity")
                );
            })
        ).toHaveLength(1);
    });

    it("adds a merged artist under the ID they're now part of", async () => {
        const mergedIntoId = "5AyEXCtu3xnnsTGCo4RVZh";

        TestUtils.stubPocketbase((_url, options) =>
            options.method === "POST"
                ? Response.json(JSON.parse(String(options.body)))
                : Response.json({ items: [] })
        );

        const result = await new ArtistRegistry({
            client: new PocketbaseClient(TestUtils.POCKETBASE_CONFIG),
            pages: { read: async () => ({ ...PAGE, mergedIntoId }) },
        }).add(ID);

        expect(result.spotifyId).toBe(mergedIntoId);
    });

    it("preserves a concurrent owner create", async () => {
        let lookups = 0;
        const existing = {
            displayName: "Concurrent owner name",
            id: "111111111111111",
            spotifyId: ID,
            syncEnabled: true,
        };
        const fetch = TestUtils.stubPocketbase((url, options) => {
            if (options.method === "POST") {
                return Response.json(
                    {
                        data: {
                            spotifyId: { code: "validation_not_unique" },
                        },
                    },
                    { status: 400 }
                );
            }

            return Response.json({
                items: ++lookups === 1 ? [] : [existing],
            });
        });

        const pages = {
            read: vi.fn(async () => PAGE),
        };

        const result = await new ArtistRegistry({
            client: new PocketbaseClient(TestUtils.POCKETBASE_CONFIG),
            pages,
        }).add(ID);

        expect(result).toMatchObject(existing);
        expect(lookups).toBe(2);
    });

    it("does not create an artist when page validation fails", async () => {
        const fetch = TestUtils.stubPocketbase(() =>
            Response.json({ items: [] })
        );

        const registry = new ArtistRegistry({
            client: new PocketbaseClient(TestUtils.POCKETBASE_CONFIG),
            pages: {
                read: async () => {
                    throw new Error("Identity mismatch");
                },
            },
        });

        await expect(registry.add(ID)).rejects.toThrow("Identity mismatch");

        expect(fetch).toHaveBeenCalledTimes(2);
    });

    describe("track", () => {
        const setup = (existing?: Record<string, unknown>) => {
            const writes: Array<{ body: unknown; method: string }> = [];

            TestUtils.stubPocketbase((url, options) => {
                const { method = "GET" } = options;

                if (method === "GET") {
                    return Response.json({
                        items: existing == null ? [] : [existing],
                    });
                }

                const body = JSON.parse(String(options.body));

                writes.push({ body, method });

                return Response.json({
                    id: "111111111111111",
                    ...existing,
                    ...body,
                });
            });

            const pages = { read: vi.fn(async () => PAGE) };
            const registry = new ArtistRegistry({
                client: new PocketbaseClient(TestUtils.POCKETBASE_CONFIG),
                pages,
            });

            return { pages, registry, writes };
        };

        it("adds a new artist with syncing on", async () => {
            const { registry, writes } = setup();

            await expect(registry.track(ID)).resolves.toMatchObject({
                displayName: "Alex G",
                syncEnabled: true,
            });

            expect(writes).toEqual([
                {
                    body: expect.objectContaining({
                        prioritized: true,
                        spotifyId: ID,
                        syncEnabled: true,
                    }),
                    method: "POST",
                },
            ]);
        });

        it("turns syncing on for a stored artist without claiming their name", async () => {
            const { registry, writes } = setup({
                displayName: "",
                id: "111111111111111",
                spotifyId: ID,
                syncEnabled: false,
            });

            await expect(registry.track(ID)).resolves.toMatchObject({
                displayName: "Alex G",
                syncEnabled: true,
            });

            expect(writes).toEqual([
                {
                    body: {
                        nextAttemptAt: "",
                        prioritized: true,
                        syncEnabled: true,
                    },
                    method: "PATCH",
                },
            ]);
        });

        it("turns syncing on for who a merged artist is now part of", async () => {
            const mergedIntoId = "5AyEXCtu3xnnsTGCo4RVZh";
            const stored = [
                { id: "111111111111111", spotifyId: ID },
                { id: "222222222222222", spotifyId: mergedIntoId },
            ].map((artist) => ({
                ...artist,
                displayName: "Alex G",
                syncEnabled: false,
            }));
            const updated: string[] = [];

            TestUtils.stubPocketbase((url, options) => {
                const { pathname, searchParams } = new URL(url);

                if (options.method === "PATCH") {
                    updated.push(pathname);

                    return Response.json({
                        ...stored.find(({ id }) => pathname.endsWith(id)),
                        ...JSON.parse(String(options.body)),
                    });
                }

                const filter = searchParams.get("filter") ?? "";

                return Response.json({
                    items: stored.filter(({ spotifyId }) =>
                        filter.includes(spotifyId)
                    ),
                });
            });

            const artist = await new ArtistRegistry({
                client: new PocketbaseClient(TestUtils.POCKETBASE_CONFIG),
                pages: { read: async () => ({ ...PAGE, mergedIntoId }) },
            }).track(ID);

            expect(artist).toMatchObject({
                spotifyId: mergedIntoId,
                syncEnabled: true,
            });
            expect(updated).toEqual([
                "/api/collections/artists/records/222222222222222",
            ]);
        });

        it("only prioritizes an artist who is waiting for their first sync", async () => {
            const { pages, registry, writes } = setup({
                displayName: "Alex G",
                id: "111111111111111",
                nextAttemptAt: "",
                prioritized: false,
                spotifyId: ID,
                syncEnabled: true,
            });

            await registry.track(ID);

            expect(pages.read).not.toHaveBeenCalled();
            expect(writes).toEqual([
                { body: { prioritized: true }, method: "PATCH" },
            ]);
        });

        it.each([
            { nextAttemptAt: "", prioritized: true },
            {
                nextAttemptAt: "2026-12-28 00:00:00.000Z",
                prioritized: false,
            },
        ])(
            "leaves an artist who was already requested or synced alone: %j",
            async (queue) => {
                const { pages, registry, writes } = setup({
                    ...queue,
                    displayName: "Alex G",
                    id: "111111111111111",
                    spotifyId: ID,
                    syncEnabled: true,
                });

                await registry.track(ID);

                expect(pages.read).not.toHaveBeenCalled();
                expect(writes).toEqual([]);
            }
        );

        it("doesn't turn syncing on when the artist's page can't be read", async () => {
            const { pages, registry, writes } = setup({
                displayName: "Alex G",
                id: "111111111111111",
                spotifyId: ID,
                syncEnabled: false,
            });

            pages.read.mockRejectedValue(new Error("Unreadable"));

            await expect(registry.track(ID)).rejects.toThrow("Unreadable");

            expect(writes).toEqual([]);
        });
    });
});
