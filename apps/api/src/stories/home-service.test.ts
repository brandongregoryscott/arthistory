import type { Home } from "@repo/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HomeService } from "./home-service";

const NOW = Date.UTC(2026, 11, 24);

const EMPTY_HOME: Home = { featured: null, shelves: [] };

describe("HomeService", () => {
    beforeEach(() => {
        vi.useFakeTimers({ now: NOW });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    const createStore = () => ({
        addCurves: vi.fn(async () => EMPTY_HOME),
        listCandidates: vi.fn(async () => []),
    });

    it("reuses the page for five minutes", async () => {
        const storyStore = createStore();
        const service = new HomeService({ storyStore });

        await Promise.all([service.get(), service.get()]);
        vi.advanceTimersByTime(299999);
        await service.get();
        expect(storyStore.listCandidates).toHaveBeenCalledOnce();

        vi.advanceTimersByTime(1);
        await service.get();
        expect(storyStore.listCandidates).toHaveBeenCalledTimes(2);
    });

    it("tries again after a failure", async () => {
        const storyStore = createStore();
        const service = new HomeService({ storyStore });

        storyStore.listCandidates.mockRejectedValueOnce(
            new Error("unavailable")
        );

        await expect(service.get()).rejects.toThrow("unavailable");
        await expect(service.get()).resolves.toBe(EMPTY_HOME);
    });
});
