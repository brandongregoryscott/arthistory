import type { ArtistStories, Home, HomeSelection, Story } from "@repo/common";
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

    it("chooses the page again every five minutes", async () => {
        const storyStore = createStore();
        const service = new HomeService({
            findCurrentId: (id) => id,
            storyStore,
        });

        service.start(vi.fn());
        await vi.advanceTimersByTimeAsync(299999);
        expect(storyStore.listCandidates).toHaveBeenCalledOnce();

        await vi.advanceTimersByTimeAsync(1);
        expect(storyStore.listCandidates).toHaveBeenCalledTimes(2);

        service.stop();
        await vi.advanceTimersByTimeAsync(300000);
        expect(storyStore.listCandidates).toHaveBeenCalledTimes(2);
    });

    it("serves the last page while choosing the next", async () => {
        const storyStore = createStore();
        const service = new HomeService({
            findCurrentId: (id) => id,
            storyStore,
        });

        await service.refresh();
        storyStore.listCandidates.mockReturnValue(new Promise(() => {}));
        void service.refresh();

        await expect(service.get()).resolves.toBe(EMPTY_HOME);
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

        storyStore.listCandidates.mockResolvedValue(candidates);
        await new HomeService({
            findCurrentId: () => "current",
            storyStore,
        }).get();

        const [selection] = storyStore.addCurves.mock.calls[0] ?? [];

        expect(selection?.featured?.id).toBe("current");
        expect(JSON.stringify(selection)).not.toContain('"old"');
    });

    it("tries again after a failure", async () => {
        const storyStore = createStore();
        const service = new HomeService({
            findCurrentId: (id) => id,
            storyStore,
        });

        storyStore.listCandidates.mockRejectedValueOnce(
            new Error("unavailable")
        );

        await expect(service.get()).rejects.toThrow("unavailable");
        await expect(service.get()).resolves.toBe(EMPTY_HOME);
    });
});
