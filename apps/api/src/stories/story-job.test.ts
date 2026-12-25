import type { ArtistSnapshot } from "@repo/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DueArtist, SaveStoriesOptions } from "./story-store";
import { TestUtils } from "../../test/test-utils";
import { StoryJob } from "./story-job";

const NOW = Date.UTC(2026, 11, 24);

const snapshot = (
    timestamp: string,
    followers: null | number
): ArtistSnapshot => ({
    capturedAt: timestamp,
    followers,
    id: TestUtils.createDueArtist(1).spotifyId,
    popularity: null,
    timestamp,
});

const createJob = (artists: DueArtist[]) => {
    const list = vi.fn(async () => [
        snapshot("2026-12-07T00:00:00.000Z", 100),
        snapshot("2026-12-14T00:00:00.000Z", 150),
    ]);
    const listDue = vi.fn(async (cursor: string) =>
        artists.filter((artist) => artist.recordId > cursor).slice(0, 2)
    );
    const save = vi.fn(async (_options: SaveStoriesOptions) => undefined);

    return {
        job: new StoryJob({
            snapshotStore: { list },
            storyStore: { listDue, save },
        }),
        list,
        listDue,
        save,
    };
};

describe("StoryJob", () => {
    beforeEach(() => {
        vi.useFakeTimers({ now: NOW });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("saves the stories, curve and latest count for every due artist", async () => {
        const { job, save } = createJob([
            TestUtils.createDueArtist(1),
            TestUtils.createDueArtist(2),
            TestUtils.createDueArtist(3),
        ]);

        expect(await job.run(vi.fn())).toStrictEqual({
            failed: 0,
            saved: 3,
        });
        expect(save.mock.calls[0]?.[0]).toMatchObject({
            artist: TestUtils.createDueArtist(1),
            computedAt: NOW,
            curve: [
                { x: 0, y: 0.667 },
                { x: 1, y: 1 },
            ],
            stories: [{ kind: "steady" }],
            summary: {
                firstTime: Date.UTC(2026, 11, 7),
                followers: 150,
                time: Date.UTC(2026, 11, 14),
            },
        });
    });

    it("records artists without usable readings, so they aren't retried every run", async () => {
        const { job, list, save } = createJob([TestUtils.createDueArtist(1)]);

        list.mockResolvedValue([snapshot("2026-12-14T00:00:00.000Z", null)]);
        await job.run(vi.fn());

        expect(save.mock.calls[0]?.[0]).toMatchObject({
            curve: [],
            stories: [],
            summary: undefined,
        });
    });

    it("reports a failed artist and moves on to the next", async () => {
        const { job, list, save } = createJob([
            TestUtils.createDueArtist(1),
            TestUtils.createDueArtist(2),
        ]);
        const onError = vi.fn();

        list.mockRejectedValueOnce(new Error("unavailable"));

        expect(await job.run(onError)).toStrictEqual({
            failed: 1,
            saved: 1,
        });
        expect(onError).toHaveBeenCalledOnce();
        expect(save.mock.calls[0]?.[0].artist).toStrictEqual(
            TestUtils.createDueArtist(2)
        );
    });

    it("runs on a timer without overlapping, until stopped", async () => {
        const { job, listDue } = createJob([]);

        let finish: (artists: DueArtist[]) => void = () => undefined;

        listDue.mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    finish = resolve;
                })
        );

        job.start({ onError: vi.fn(), onFinish: vi.fn() });
        await vi.advanceTimersByTimeAsync(180000);
        expect(listDue).toHaveBeenCalledOnce();

        finish([]);
        await vi.advanceTimersByTimeAsync(60000);
        expect(listDue).toHaveBeenCalledTimes(2);

        job.stop();
        await vi.advanceTimersByTimeAsync(180000);
        expect(listDue).toHaveBeenCalledTimes(2);
    });
});
