import { WEEK_MS } from "@repo/common";
import { screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Analytics } from "@/utils/analytics";
import type { ApiStub } from "../../test/render-app";
import { renderApp } from "../../test/render-app";
import { TestArtist } from "../../test/test-artist";

const OLD_ID = "0DusterDusterDuster000";

const createApi = (changes: ApiStub = {}): ApiStub => ({
    "/artists": { [TestArtist.ID]: TestArtist.create() },
    "/home": { featured: null, shelves: [] },
    [`/artists/${TestArtist.ID}/snapshots`]: TestArtist.createSnapshots(),
    [`/artists/${TestArtist.ID}/songs/snapshots`]: [],
    ...changes,
});

const findHeading = async (name: string) =>
    screen.findByRole("heading", { level: 1, name });

describe("artist page", () => {
    beforeEach(() => {
        vi.spyOn(Analytics, "track").mockReturnValue(undefined);
    });

    it("shows a tracked artist's history", async () => {
        renderApp(`/artists/${TestArtist.ID}`, createApi());

        expect(await findHeading("Duster")).toBeDefined();
        expect(screen.getByText("2,100")).toBeDefined();
        expect(
            screen.getByRole("img", { name: /^Duster's Spotify followers/ })
        ).toBeDefined();
        expect(
            screen.getByRole("link", { name: "Open in Spotify" })
        ).toHaveProperty(
            "href",
            `https://open.spotify.com/artist/${TestArtist.ID}`
        );
        expect(document.title).toBe("Duster · arthistory");
        expect(Analytics.track).toHaveBeenCalledExactlyOnceWith(
            "Artist Viewed",
            {
                artistId: TestArtist.ID,
                hasTopSongs: false,
                isFound: true,
                isSyncEnabled: true,
                readingCount: 12,
            }
        );
    });

    it("finds the artist when the address has their slug", async () => {
        renderApp(
            "/artists/duster",
            createApi({ "/artists/slugs/duster": TestArtist.create() })
        );

        expect(await findHeading("Duster")).toBeDefined();
    });

    it.each([
        { idOrSlug: OLD_ID, label: "ID" },
        { idOrSlug: "duster-2", label: "slug" },
    ])(
        "sends a merged artist's old $label to who they're now part of",
        async (testCase) => {
            const { idOrSlug } = testCase;
            const { router } = renderApp(
                `/artists/${idOrSlug}`,
                createApi({
                    "/artists": {
                        [OLD_ID]: TestArtist.create(),
                        [TestArtist.ID]: TestArtist.create(),
                    },
                    "/artists/slugs/duster-2": TestArtist.create(),
                })
            );

            expect(await findHeading("Duster")).toBeDefined();
            expect(router.state.location.pathname).toBe("/artists/duster");
            expect(Analytics.track).toHaveBeenCalledExactlyOnceWith(
                "Artist Viewed",
                expect.objectContaining({ artistId: TestArtist.ID })
            );
        }
    );

    it("says when no artist has the slug", async () => {
        renderApp("/artists/nobody", {});

        expect(await findHeading("Artist not found")).toBeDefined();
    });

    it("still shows the history when songs fail to load", async () => {
        renderApp(
            `/artists/${TestArtist.ID}`,
            createApi({
                [`/artists/${TestArtist.ID}/songs/snapshots`]: new Error(
                    "down"
                ),
            })
        );

        expect(await findHeading("Duster")).toBeDefined();
    });

    it("says when the page didn't load", async () => {
        renderApp(
            `/artists/${TestArtist.ID}`,
            createApi({
                [`/artists/${TestArtist.ID}/snapshots`]: new Error("down"),
            })
        );

        expect(await findHeading("This page didn't load")).toBeDefined();
        expect(Analytics.track).not.toHaveBeenCalled();
    });

    it("explains that a new artist's first numbers are on the way", async () => {
        renderApp(
            `/artists/${TestArtist.ID}`,
            createApi({
                "/artists": {
                    [TestArtist.ID]: TestArtist.create({ isTracked: false }),
                },
                [`/artists/${TestArtist.ID}/snapshots`]: [],
            })
        );

        expect(await findHeading("Duster")).toBeDefined();
        expect(screen.getByText(/^They've just been added/)).toBeDefined();
        expect(
            screen.queryByRole("button", { name: "Start tracking" })
        ).toBeNull();
    });

    it("offers to start tracking an artist who isn't stored", async () => {
        const { fetch } = renderApp(
            `/artists/${TestArtist.ID}`,
            createApi({
                "/artists": {},
                [`/artists/${TestArtist.ID}/request`]: TestArtist.create({
                    isTracked: false,
                }),
                [`/artists/${TestArtist.ID}/snapshots`]: [],
            })
        );

        expect(await findHeading("This artist isn't here yet")).toBeDefined();
        await userEvent.click(
            screen.getByRole("button", { name: "Start tracking" })
        );

        expect(
            await screen.findByRole("button", { name: "Added" })
        ).toBeDefined();
        expect(fetch).toHaveBeenCalledWith(
            expect.stringContaining(`/artists/${TestArtist.ID}/request`),
            { method: "POST" }
        );
    });

    it("offers to restart a history that stopped", async () => {
        renderApp(
            `/artists/${TestArtist.ID}`,
            createApi({
                "/artists": {
                    [TestArtist.ID]: TestArtist.create({ syncEnabled: false }),
                },
                [`/artists/${TestArtist.ID}/snapshots`]:
                    TestArtist.createSnapshots(Date.now() - 52 * WEEK_MS),
            })
        );

        expect(
            await screen.findByRole("heading", {
                name: /^This history pauses in/,
            })
        ).toBeDefined();
        expect(
            screen.getByRole("button", { name: "Turn on weekly updates" })
        ).toBeDefined();
    });
});
