import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ArtistPageClient } from "../artists/artist-page-client";
import type { SyncArtist, SyncMode, SyncPolicy } from "./artist-sync-store";
import { ArtistPageHttpError } from "../artists/artist-page-client";
import { ArtistPageContentError } from "../artists/parse-artist-page";
import { ArtistSyncJob } from "./artist-sync-job";

const NOW = Date.UTC(2026, 11, 27);

const MINUTE_MS = 60 * 1000;

const ARTIST: SyncArtist = {
    displayName: "Alex G",
    id: "artist-record",
    mergedIntoId: "",
    metadataNextAttemptAt: "",
    metadataSource: "spotify-public-page",
    nextAttemptAt: "2026-12-21 00:00:00.000Z",
    spotifyId: "6lcwlkAjBPSKnFBZjjZFJs",
    syncEnabled: true,
};

const UNNAMED: SyncArtist = { ...ARTIST, displayName: "", id: "unnamed" };

const PAGE = {
    displayName: "Alex G",
    metrics: { followers: 10, monthlyListeners: 20, popularity: null },
    songs: [],
    spotifyId: ARTIST.spotifyId,
};

const POLICY: SyncPolicy = {
    cooldownUntil: 0,
    enabledModes: ["snapshots"],
    intervalMs: 3000,
    timeoutMs: 20000,
};

/** Takes a second. */
const readSlowly = () =>
    new Promise<typeof PAGE>((resolve) => {
        setTimeout(() => resolve(PAGE), 1000);
    });

const createJob = (policy: Partial<SyncPolicy> = {}) => {
    const store = {
        findDue: vi.fn(
            async (mode: SyncMode): Promise<SyncArtist | undefined> =>
                mode === "names" ? UNNAMED : ARTIST
        ),
        getArtist: vi.fn(async (id: string) =>
            id === UNNAMED.id ? UNNAMED : ARTIST
        ),
        getPolicy: vi.fn(async () => ({ ...POLICY, ...policy })),
        pauseUntil: vi.fn(async () => undefined),
        release: vi.fn(async () => undefined),
        reserve: vi.fn(async () => undefined),
        savePage: vi.fn(async () => undefined),
    };
    const read = vi.fn<ArtistPageClient["read"]>(async () => PAGE);
    const listeners = { onError: vi.fn(), onResult: vi.fn() };
    const job = new ArtistSyncJob({ pages: { read }, store });

    return { job, listeners, read, store };
};

describe("ArtistSyncJob", () => {
    beforeEach(() => {
        vi.useFakeTimers({ now: NOW });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("reserves an artist, reads their page and saves it", async () => {
        const { job, listeners, read, store } = createJob();

        job.start(listeners);
        await vi.advanceTimersByTimeAsync(0);

        expect(store.reserve).toHaveBeenCalledExactlyOnceWith({
            artist: ARTIST,
            mode: "snapshots",
            now: NOW,
        });
        expect(read).toHaveBeenCalledExactlyOnceWith(ARTIST.spotifyId, {
            signal: expect.any(AbortSignal),
            timeoutMs: 20000,
        });
        expect(store.savePage).toHaveBeenCalledExactlyOnceWith({
            artist: ARTIST,
            capturedAt: NOW,
            mode: "snapshots",
            page: PAGE,
        });
        expect(listeners.onResult).toHaveBeenCalledExactlyOnceWith({
            artistId: ARTIST.id,
            mode: "snapshots",
            status: "saved",
        });
    });

    it("counts the time a page takes towards the interval", async () => {
        const { job, listeners, read } = createJob();

        read.mockImplementation(readSlowly);

        job.start(listeners);
        await vi.advanceTimersByTimeAsync(2999);
        expect(read).toHaveBeenCalledOnce();
        await vi.advanceTimersByTimeAsync(1);
        expect(read).toHaveBeenCalledTimes(2);
    });

    it("never reads two pages at once", async () => {
        const { job, listeners, read } = createJob();

        read.mockImplementation(() => new Promise(() => undefined));

        job.start(listeners);
        job.start(listeners);
        await vi.advanceTimersByTimeAsync(10 * MINUTE_MS);

        expect(read).toHaveBeenCalledOnce();
    });

    it("takes turns between snapshots and names", async () => {
        const { job, listeners } = createJob({
            enabledModes: ["snapshots", "names"],
        });

        job.start(listeners);
        await vi.advanceTimersByTimeAsync(6000);

        expect(
            listeners.onResult.mock.calls.map(([result]) => result.mode)
        ).toEqual(["snapshots", "names", "snapshots"]);
    });

    it("moves on to the other kind when nobody is due for the first", async () => {
        const { job, listeners, store } = createJob({
            enabledModes: ["snapshots", "names"],
        });

        store.findDue.mockResolvedValueOnce(undefined);
        job.start(listeners);
        await vi.advanceTimersByTimeAsync(0);

        expect(listeners.onResult.mock.calls[0]?.[0].mode).toBe("names");
    });

    it.each([
        { label: "syncing is off", policy: { enabledModes: [] } },
        {
            label: "it's cooling down",
            policy: { cooldownUntil: NOW + 5 * MINUTE_MS },
        },
    ])("checks again every minute while $label", async (testCase) => {
        const { policy } = testCase;
        const { job, listeners, store } = createJob(policy);

        job.start(listeners);
        await vi.advanceTimersByTimeAsync(2 * MINUTE_MS);

        expect(store.getPolicy).toHaveBeenCalledTimes(3);
        expect(store.findDue).not.toHaveBeenCalled();
    });

    it.each([
        {
            error: new Error("fetch failed"),
            label: "a failed request",
            retryTime: NOW + 5 * MINUTE_MS,
        },
        {
            error: new ArtistPageHttpError({ retryAfterMs: null, status: 500 }),
            label: "a server error",
            retryTime: NOW + 5 * MINUTE_MS,
        },
        {
            error: new ArtistPageHttpError({ retryAfterMs: 1000, status: 429 }),
            label: "throttling with a short Retry-After",
            retryTime: NOW + 60 * MINUTE_MS,
        },
        {
            error: new ArtistPageHttpError({
                retryAfterMs: 120 * MINUTE_MS,
                status: 429,
            }),
            label: "throttling with a long Retry-After",
            retryTime: NOW + 120 * MINUTE_MS,
        },
    ])("pauses after $label", async (testCase) => {
        const { error, retryTime } = testCase;
        const { job, listeners, read, store } = createJob();

        read.mockRejectedValue(error);
        job.start(listeners);
        await vi.advanceTimersByTimeAsync(0);

        expect(store.pauseUntil).toHaveBeenCalledExactlyOnceWith(retryTime);
        expect(store.savePage).not.toHaveBeenCalled();
        expect(listeners.onResult).toHaveBeenCalledExactlyOnceWith({
            artistId: ARTIST.id,
            error,
            mode: "snapshots",
            status: "failed",
        });
    });

    it("moves on to the next artist when a page can't be used", async () => {
        const { job, listeners, read, store } = createJob();
        const error = new ArtistPageContentError("missing a name");

        read.mockRejectedValueOnce(error);
        job.start(listeners);
        await vi.advanceTimersByTimeAsync(3000);

        expect(store.pauseUntil).not.toHaveBeenCalled();
        expect(
            listeners.onResult.mock.calls.map(([result]) => result.status)
        ).toEqual(["failed", "saved"]);
    });

    it("pauses after five unusable pages in a row", async () => {
        const { job, listeners, read, store } = createJob();
        const error = new ArtistPageContentError("missing initialState");

        // A page that works starts the count again.
        for (let count = 0; count < 4; count += 1) {
            read.mockRejectedValueOnce(error);
        }

        read.mockResolvedValueOnce(PAGE);
        read.mockRejectedValue(error);
        job.start(listeners);
        await vi.advanceTimersByTimeAsync(8 * 3000);
        expect(read).toHaveBeenCalledTimes(9);
        expect(store.pauseUntil).not.toHaveBeenCalled();

        await vi.advanceTimersByTimeAsync(3000);
        expect(store.pauseUntil).toHaveBeenCalledExactlyOnceWith(
            Date.now() + 5 * MINUTE_MS
        );
    });

    it("saves a merged artist and reports who they're now part of", async () => {
        const { job, listeners, read, store } = createJob();
        const mergedIntoId = "5AyEXCtu3xnnsTGCo4RVZh";

        read.mockResolvedValue({ ...PAGE, mergedIntoId });
        job.start(listeners);
        await vi.advanceTimersByTimeAsync(0);

        expect(store.savePage).toHaveBeenCalledOnce();
        expect(listeners.onResult).toHaveBeenCalledExactlyOnceWith({
            artistId: ARTIST.id,
            mergedIntoId,
            mode: "snapshots",
            status: "saved",
        });
    });

    it("reports an artist whose merge was undone", async () => {
        const { job, listeners, store } = createJob();
        const mergedIntoId = "5AyEXCtu3xnnsTGCo4RVZh";

        store.getArtist.mockResolvedValue({ ...ARTIST, mergedIntoId });
        job.start(listeners);
        await vi.advanceTimersByTimeAsync(0);

        expect(listeners.onResult).toHaveBeenCalledExactlyOnceWith({
            artistId: ARTIST.id,
            mode: "snapshots",
            status: "saved",
            unmergedFromId: mergedIntoId,
        });
    });

    it("skips an artist the owner turned off while their page was being read", async () => {
        const { job, listeners, store } = createJob();

        store.getArtist.mockResolvedValue({ ...ARTIST, syncEnabled: false });
        job.start(listeners);
        await vi.advanceTimersByTimeAsync(0);

        expect(store.savePage).not.toHaveBeenCalled();
        expect(listeners.onResult.mock.calls[0]?.[0].status).toBe("skipped");
    });

    it("keeps going a minute after Pocketbase fails", async () => {
        const { job, listeners, store } = createJob();
        const error = new Error("unavailable");

        store.getPolicy.mockRejectedValueOnce(error);
        job.start(listeners);
        await vi.advanceTimersByTimeAsync(0);
        expect(listeners.onError).toHaveBeenCalledExactlyOnceWith(error);

        await vi.advanceTimersByTimeAsync(MINUTE_MS);
        expect(listeners.onResult).toHaveBeenCalledOnce();
    });

    it("releases the artist being read when stopped, and starts no others", async () => {
        const { job, listeners, read, store } = createJob();

        read.mockImplementation(
            (_id, options) =>
                new Promise((_resolve, reject) => {
                    options?.signal?.addEventListener("abort", () =>
                        reject(new Error("aborted"))
                    );
                })
        );

        job.start(listeners);
        await vi.advanceTimersByTimeAsync(500);
        await job.stop();
        await vi.advanceTimersByTimeAsync(10 * MINUTE_MS);

        expect(store.release).toHaveBeenCalledExactlyOnceWith(
            ARTIST,
            "snapshots"
        );
        expect(store.pauseUntil).not.toHaveBeenCalled();
        expect(store.savePage).not.toHaveBeenCalled();
        expect(read).toHaveBeenCalledOnce();
    });

    it("still pauses when Spotify throttles a request during shutdown", async () => {
        const { job, listeners, read, store } = createJob();

        read.mockImplementation(async () => {
            void job.stop();
            throw new ArtistPageHttpError({ retryAfterMs: null, status: 429 });
        });

        job.start(listeners);
        await vi.advanceTimersByTimeAsync(0);

        expect(store.pauseUntil).toHaveBeenCalledOnce();
        expect(store.release).not.toHaveBeenCalled();
    });

    it("finishes saving when stopped", async () => {
        const { job, listeners, store } = createJob();
        let isSaved = false;

        store.savePage.mockImplementation(async () => {
            await new Promise((resolve) => {
                setTimeout(resolve, 1000);
            });
            isSaved = true;
        });

        job.start(listeners);
        await vi.advanceTimersByTimeAsync(500);

        const stopped = job.stop();

        await vi.advanceTimersByTimeAsync(500);
        await stopped;

        expect(isSaved).toBe(true);
    });
});
