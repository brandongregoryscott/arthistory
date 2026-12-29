import type {
    Artist,
    ArtistStories,
    Home,
    HomeSelection,
    Story,
} from "@repo/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HomeService } from "./home-service";

const NOW = Date.UTC(2026, 11, 24);

const STORY: Story = {
    detail: "",
    headline: "Growing",
    kind: "climb",
    score: 1,
    size: 100,
};

const EMPTY_HOME: Home = { featured: null, shelves: [] };

describe("HomeService", () => {
    beforeEach(() => {
        vi.useFakeTimers({ now: NOW });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    const createStore = () => ({
        addCurves: vi.fn(async (_selection: HomeSelection) => EMPTY_HOME),
        listCandidates: vi.fn(async (): Promise<ArtistStories[]> => []),
    });

    it("reuses the page for five minutes", async () => {
        const storyStore = createStore();
        const service = new HomeService({
            listArtists: () => ({}),
            storyStore,
        });

        await Promise.all([service.get(), service.get()]);
        vi.advanceTimersByTime(299999);
        await service.get();
        expect(storyStore.listCandidates).toHaveBeenCalledOnce();

        vi.advanceTimersByTime(1);
        await service.get();
        expect(storyStore.listCandidates).toHaveBeenCalledTimes(2);
    });

    it("leaves out artists who were merged into another", async () => {
        const storyStore = createStore();
        const candidates = ["old", "current"].map((id) => ({
            firstTime: Date.UTC(2020, 0, 20),
            followers: 2_000_000,
            id,
            name: "Duster",
            stories: [STORY],
            time: NOW,
        }));
        const current: Artist = {
            id: "current",
            isTracked: true,
            name: "Duster",
            syncEnabled: true,
        };

        storyStore.listCandidates.mockResolvedValue(candidates);
        await new HomeService({
            listArtists: () => ({ current, old: current }),
            storyStore,
        }).get();

        const [selection] = storyStore.addCurves.mock.calls[0] ?? [];

        expect(selection?.featured?.id).toBe("current");
        expect(JSON.stringify(selection)).not.toContain('"old"');
    });

    it("tries again after a failure", async () => {
        const storyStore = createStore();
        const service = new HomeService({
            listArtists: () => ({}),
            storyStore,
        });

        storyStore.listCandidates.mockRejectedValueOnce(
            new Error("unavailable")
        );

        await expect(service.get()).rejects.toThrow("unavailable");
        await expect(service.get()).resolves.toBe(EMPTY_HOME);
    });
});
