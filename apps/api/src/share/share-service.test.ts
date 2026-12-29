import type { ArtistSnapshot, Artist } from "@repo/common";
import { WEEK_MS } from "@repo/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShareService } from "./share-service";

const NOW = Date.UTC(2026, 11, 24);

const ID = "4Z8W4fKeB5YxbusRsdQVPb";

const SHELL =
    "<head><!-- share --><title>arthistory</title><!-- /share --></head>";

const createArtist = (name = "Mon Leiden"): Artist => ({
    id: ID,
    isTracked: true,
    name,
    syncEnabled: true,
});

const createSnapshots = (): ArtistSnapshot[] =>
    Array.from({ length: 12 }, (_item, week) => ({
        followers: 1000 + week * 100,
        id: `${week}`,
        popularity: null,
        timestamp: new Date(NOW - (11 - week) * WEEK_MS).toISOString(),
    }));

describe("ShareService", () => {
    beforeEach(() => {
        vi.useFakeTimers({ now: NOW });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    const createService = (artists: Record<string, Artist>) => {
        const options = {
            findArtistBySlug: vi.fn((slug: string) =>
                Object.values(artists).find((artist) => artist.slug === slug)
            ),
            listArtists: vi.fn(() => artists),
            listSnapshots: vi.fn(async () => createSnapshots()),
            readShell: vi.fn(async () => SHELL),
            renderCard: vi.fn(async () => new Uint8Array([1, 2, 3])),
            webUrl: "https://example.com",
        };

        return { options, service: new ShareService(options) };
    };

    it("describes a tracked artist, with an image URL that changes with each reading", async () => {
        const { service } = createService({ [ID]: createArtist() });
        const page = await service.getPage(ID, vi.fn());

        expect(page).toContain("<title>Mon Leiden · arthistory</title>");
        expect(page).toContain(
            `<meta property="og:url" content="https://example.com/artists/${ID}" />`
        );
        expect(page).toContain(
            `<meta property="og:image" content="https://example.com/artists/${ID}/preview.png?v=${NOW}" />`
        );
    });

    it("describes an artist by their slug, and links to it", async () => {
        const { service } = createService({
            [ID]: { ...createArtist(), slug: "mon-leiden" },
        });
        const page = await service.getPage("mon-leiden", vi.fn());

        expect(page).toContain("<title>Mon Leiden · arthistory</title>");
        expect(page).toContain(
            '<meta property="og:url" content="https://example.com/artists/mon-leiden" />'
        );
        await expect(service.getPage(ID, vi.fn())).resolves.toBe(page);
    });

    it("describes who a merged artist is now part of", async () => {
        const mergedId = "5AyEXCtu3xnnsTGCo4RVZh";
        const { options, service } = createService({
            [mergedId]: createArtist(),
        });

        await expect(service.getPage(mergedId, vi.fn())).resolves.toContain(
            `content="https://example.com/artists/${ID}/preview.png?v=${NOW}"`
        );
        expect(options.listSnapshots).toHaveBeenCalledExactlyOnceWith(ID);
    });

    it("serves the plain page for artists it can't describe", async () => {
        const { options, service } = createService({});

        await expect(service.getPage(ID, vi.fn())).resolves.toBe(SHELL);
        await expect(service.getPage("not-an-id", vi.fn())).resolves.toBe(
            SHELL
        );
        expect(options.listArtists).toHaveBeenCalledOnce();
    });

    it("describes an artist once they're tracked", async () => {
        const { options, service } = createService({});

        await expect(service.getPage(ID, vi.fn())).resolves.toBe(SHELL);
        await expect(service.getImage(ID)).resolves.toBeUndefined();

        options.listArtists.mockReturnValue({ [ID]: createArtist() });

        await expect(service.getPage(ID, vi.fn())).resolves.toContain(
            "Mon Leiden"
        );
        await expect(service.getImage(ID)).resolves.toBeDefined();
    });

    it("still serves the page when the history fails to load", async () => {
        const { options, service } = createService({ [ID]: createArtist() });
        const onError = vi.fn();

        options.listSnapshots.mockRejectedValueOnce(new Error("unavailable"));

        await expect(service.getPage(ID, onError)).resolves.toBe(SHELL);
        expect(onError).toHaveBeenCalledWith(new Error("unavailable"));
        await expect(service.getPage(ID, onError)).resolves.toContain(
            "Mon Leiden"
        );
    });

    it("renders each card once until the history is read again", async () => {
        const { options, service } = createService({ [ID]: createArtist() });

        await Promise.all([service.getImage(ID), service.getImage(ID)]);
        expect(options.renderCard).toHaveBeenCalledOnce();
        expect(options.renderCard).toHaveBeenCalledWith(
            expect.objectContaining({ name: "Mon Leiden" })
        );

        vi.advanceTimersByTime(15 * 60 * 1000);
        await service.getImage(ID);
        expect(options.listSnapshots).toHaveBeenCalledTimes(2);
        expect(options.renderCard).toHaveBeenCalledTimes(2);
    });

    it("has no image for artists who aren't tracked", async () => {
        const { options, service } = createService({});

        await expect(service.getImage(ID)).resolves.toBeUndefined();
        expect(options.renderCard).not.toHaveBeenCalled();
    });
});
