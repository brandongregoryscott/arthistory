import type { Artist } from "@repo/common";
import { screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Analytics } from "@/utils/analytics";
import type { ApiStub } from "../../test/render-app";
import { renderApp } from "../../test/render-app";
import { TestArtist } from "../../test/test-artist";

const search = async (text: string, api: ApiStub) => {
    const app = renderApp("/", {
        "/home": { featured: null, shelves: [] },
        ...api,
    });
    const [input] = await screen.findAllByRole("combobox", {
        name: "Find an artist",
    });

    if (input === undefined) {
        throw new Error("The page has no search box.");
    }

    await userEvent.click(input);
    await userEvent.paste(text);

    return app;
};

const searchByName = async (artists: Artist[]) =>
    search("dust", { "/artists/search": artists });

describe("artist search", () => {
    beforeEach(() => {
        vi.spyOn(Analytics, "track").mockReturnValue(undefined);
    });

    it("opens the artist that's picked", async () => {
        const { router } = await searchByName([TestArtist.create()]);

        await userEvent.click(
            await screen.findByRole("option", { name: "Duster" })
        );

        await waitFor(() =>
            expect(router.state.location.pathname).toBe("/artists/duster")
        );
        expect(Analytics.track).toHaveBeenCalledWith("Artist Searched", {
            isLink: false,
            query: "dust",
            totalCount: 1,
        });
        expect(Analytics.track).toHaveBeenCalledWith("Artist Selected", {
            artistId: TestArtist.ID,
            source: "search",
        });
    });

    it("can open an artist who was just added", async () => {
        await searchByName([TestArtist.create({ isTracked: false })]);

        expect(
            await screen.findByRole("option", { name: /Duster.*Just added/ })
        ).toBeDefined();
    });

    it("offers to track a stored artist who isn't updated, instead of opening them", async () => {
        await searchByName([
            TestArtist.create({ isTracked: false, syncEnabled: false }),
        ]);

        expect(
            await screen.findByRole("button", { name: "Start tracking" })
        ).toBeDefined();
        expect(screen.queryByRole("option")).toBeNull();
    });

    it("offers to add an artist from their Spotify link", async () => {
        const { fetch } = await search(
            `https://open.spotify.com/artist/${TestArtist.ID}?si=private`,
            { "/artists": {} }
        );

        expect(await screen.findByText("New to arthistory")).toBeDefined();
        expect(
            fetch.mock.calls.some(([url]) => url.includes("/artists/search"))
        ).toBe(false);
    });

    it("explains how to add an artist when nothing matches", async () => {
        await searchByName([]);

        expect(await screen.findByText(/^No artists found/)).toBeDefined();
    });

    it("says when search is down", async () => {
        await search("dust", { "/artists/search": new Error("down") });

        expect(
            await screen.findByText("Search isn't working right now")
        ).toBeDefined();
    });
});
