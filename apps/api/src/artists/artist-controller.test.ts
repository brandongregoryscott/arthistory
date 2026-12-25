import type { Request } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TestUtils } from "../../test/test-utils";
import { ArtistController } from "./artist-controller";
import { ArtistPageHttpError } from "./artist-page";
import { ArtistSearchIndex } from "./artist-search-index";

const cache = vi.hoisted(() => ({
    list: vi.fn(),
    save: vi.fn(),
    search: vi.fn(),
}));

const track = vi.hoisted(() => vi.fn());

vi.mock("../config", () => ({
    loadPocketbaseConfig: () => ({
        email: "owner@example.com",
        password: "test-password",
        url: "http://pocketbase.invalid",
    }),
}));

vi.mock("../artists/artist-cache", () => ({
    ArtistCache: class {
        list = cache.list;

        save = cache.save;

        search = cache.search;
    },
}));

vi.mock("./artist-registry", () => ({
    ArtistRegistry: class {
        track = track;
    },
}));

const SPOTIFY_ID = "1111111111111111111111";

describe("local artist metadata controllers", () => {
    beforeEach(() => {
        vi.clearAllMocks();

        const index = new ArtistSearchIndex();

        index.add({
            aliases: ["Dust"],
            displayName: "Duster",
            id: "111111111111111",
            slug: "test-artist",
            spotifyId: SPOTIFY_ID,
            syncEnabled: false,
        });
        index.markHistory("111111111111111");
        index.finish();

        cache.list.mockImplementation((ids: string[]) => index.list(ids));

        cache.search.mockImplementation((query: string) => index.search(query));
    });

    it.each([undefined, "bad-id", [SPOTIFY_ID], "x".repeat(23)])(
        "rejects invalid song history IDs %j",
        async (id) => {
            await expect(
                ArtistController.listSongSnapshots(
                    { params: { id } } as unknown as Request,
                    TestUtils.createResponse().value
                )
            ).rejects.toMatchObject({ name: "ERROR_VALIDATION" });
        }
    );

    it("keeps the search envelope and reports history independently of enrollment without Spotify", async () => {
        const response = TestUtils.createResponse();

        await ArtistController.searchArtistsByName(
            { query: { name: "Dustr" } } as unknown as Request,
            response.value
        );

        expect(response.json).toHaveBeenCalledWith({
            data: [
                expect.objectContaining({
                    hasHistory: true,
                    id: SPOTIFY_ID,
                    isTracked: true,
                    name: "Duster",
                    syncEnabled: false,
                }),
            ],
            error: null,
        });
    });

    it("reads stored display names and preserves missing audience metrics", async () => {
        const response = TestUtils.createResponse();

        await ArtistController.listArtists(
            { query: { ids: SPOTIFY_ID } } as unknown as Request,
            response.value
        );

        expect(response.json).toHaveBeenCalledWith({
            data: {
                [SPOTIFY_ID]: expect.objectContaining({
                    followers: { href: null, total: null },
                    name: "Duster",
                    popularity: null,
                }),
            },
            error: null,
        });
    });

    it("tracks a requested artist and shows the change right away", async () => {
        const response = TestUtils.createResponse();
        const artist = {
            aliases: [],
            displayName: "Duster",
            id: "111111111111111",
            spotifyId: SPOTIFY_ID,
            syncEnabled: true,
        };

        track.mockResolvedValue(artist);

        await ArtistController.requestArtist(
            { params: { id: SPOTIFY_ID } } as unknown as Request,
            response.value
        );

        expect(cache.save).toHaveBeenCalledExactlyOnceWith(artist);
        expect(response.json).toHaveBeenCalledWith({
            data: expect.objectContaining({
                hasHistory: true,
                id: SPOTIFY_ID,
                name: "Duster",
                syncEnabled: true,
            }),
            error: null,
        });
    });

    it("reports a requested artist that Spotify doesn't have as not found", async () => {
        track.mockRejectedValue(
            new ArtistPageHttpError({ retryAfterMs: null, status: 404 })
        );

        await expect(
            ArtistController.requestArtist(
                { params: { id: SPOTIFY_ID } } as unknown as Request,
                TestUtils.createResponse().value
            )
        ).rejects.toMatchObject({ name: "ERROR_NOT_FOUND" });

        expect(cache.save).not.toHaveBeenCalled();
    });

    it("rejects an invalid requested ID before contacting Spotify", async () => {
        await expect(
            ArtistController.requestArtist(
                { params: { id: "bad-id" } } as unknown as Request,
                TestUtils.createResponse().value
            )
        ).rejects.toMatchObject({ name: "ERROR_VALIDATION" });

        expect(track).not.toHaveBeenCalled();
    });

    it.each([undefined, ["Duster"], "x".repeat(101)])(
        "rejects invalid search input %j before searching",
        async (name) => {
            const response = TestUtils.createResponse();

            await expect(
                ArtistController.searchArtistsByName(
                    { query: { name } } as unknown as Request,
                    response.value
                )
            ).rejects.toMatchObject({ name: "ERROR_VALIDATION" });

            expect(cache.search).not.toHaveBeenCalled();
        }
    );

    it.each([
        undefined,
        "bad-id",
        Array.from({ length: 51 }, (_item, number) =>
            String(number).padStart(22, "0")
        ).join(","),
    ])("rejects invalid lookup IDs %j before reading metadata", async (ids) => {
        const response = TestUtils.createResponse();

        await expect(
            ArtistController.listArtists(
                { query: { ids } } as unknown as Request,
                response.value
            )
        ).rejects.toMatchObject({ name: "ERROR_VALIDATION" });

        expect(cache.list).not.toHaveBeenCalled();
    });
});
