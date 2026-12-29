import { isEmpty } from "lodash-es";
import type { ArtistPageClient } from "../artists/artist-page-client";
import type { ArtistPage } from "../artists/parse-artist-page";
import type {
    ArtistSyncStore,
    SyncArtist,
    SyncMode,
    SyncPolicy,
} from "./artist-sync-store";
import { ArtistPageHttpError } from "../artists/artist-page-client";
import { ArtistPageContentError } from "../artists/parse-artist-page";

type ArtistSyncJobOptions = {
    pages: Pick<ArtistPageClient, "read">;
    store: Pick<
        ArtistSyncStore,
        | "findDue"
        | "getArtist"
        | "getPolicy"
        | "pauseUntil"
        | "release"
        | "reserve"
        | "savePage"
    >;
};

type ArtistSyncResult = {
    artistId: string;
    /** Why the page couldn't be read. */
    error?: unknown;
    /** Set when Spotify has merged this artist into another. */
    mergedIntoId?: string;
    mode: SyncMode;
    status: "failed" | "saved" | "skipped";
    /** Set when Spotify has undone a merge: the artist this one was part of until now. */
    unmergedFromId?: string;
};

type ArtistSyncListeners = {
    /** Called when Pocketbase fails. The job tries again after a minute. */
    onError: (error: unknown) => void;
    onResult: (result: ArtistSyncResult) => void;
};

type DueSync = { artist: SyncArtist; mode: SyncMode };

/** How long to wait when nobody is due, syncing is off or paused, or Pocketbase failed. */
const IDLE_MS = 60 * 1000;

const ERROR_COOLDOWN_MS = 5 * 60 * 1000;

const THROTTLE_COOLDOWN_MS = 60 * 60 * 1000;

/** This many in a row means Spotify changed its pages or is blocking us, not that one artist is odd. */
const MAX_UNUSABLE_PAGES = 5;

/**
 * Reads one artist's page at a time, for as long as the API runs. Each is saved before the next one
 * starts, so a restart loses at most the artist being read.
 */
class ArtistSyncJob {
    readonly #pages: ArtistSyncJobOptions["pages"];

    readonly #store: ArtistSyncJobOptions["store"];

    #controller = new AbortController();

    #isStopped = true;

    #preferredMode: SyncMode = "snapshots";

    #running: Promise<void> | undefined;

    #timer: ReturnType<typeof setTimeout> | undefined;

    /** How many pages in a row loaded but couldn't be used. */
    #unusablePages = 0;

    constructor(options: ArtistSyncJobOptions) {
        this.#pages = options.pages;
        this.#store = options.store;
    }

    /** Returns right away. */
    start(listeners: ArtistSyncListeners) {
        if (!this.#isStopped) {
            return;
        }

        this.#controller = new AbortController();
        this.#isStopped = false;
        this.#schedule(listeners, 0);
    }

    /** Gives up on a page that is still being read, but waits for one that is being saved. */
    async stop() {
        this.#isStopped = true;
        clearTimeout(this.#timer);
        this.#controller.abort();
        await this.#running;
    }

    async #findDue(policy: SyncPolicy): Promise<DueSync | undefined> {
        const now = Date.now();

        if (policy.cooldownUntil > now) {
            return undefined;
        }

        // Take turns, so a long list of one kind doesn't hold up the other.
        const modes: SyncMode[] =
            this.#preferredMode === "snapshots"
                ? ["snapshots", "names"]
                : ["names", "snapshots"];

        for (const mode of modes) {
            const artist = policy.enabledModes.includes(mode)
                ? await this.#store.findDue(mode, now)
                : undefined;

            if (artist !== undefined) {
                this.#preferredMode =
                    mode === "snapshots" ? "names" : "snapshots";

                return { artist, mode };
            }
        }

        return undefined;
    }

    /** Returns how long to wait before the next artist. */
    async #runNext(listeners: ArtistSyncListeners): Promise<number> {
        const startedAt = Date.now();
        const policy = await this.#store.getPolicy();
        const due = await this.#findDue(policy);

        if (due === undefined) {
            return IDLE_MS;
        }

        const result = await this.#sync(due, policy);

        listeners.onResult(result);

        // A failure that pauses syncing is stored, so the next run finds it and waits.
        return Math.max(0, startedAt + policy.intervalMs - Date.now());
    }

    #schedule(listeners: ArtistSyncListeners, delay: number) {
        this.#timer = setTimeout(() => {
            this.#running = this.#runNext(listeners)
                .catch((error: unknown) => {
                    listeners.onError(error);

                    return IDLE_MS;
                })
                .then((nextDelay) => {
                    if (!this.#isStopped) {
                        this.#schedule(listeners, nextDelay);
                    }
                });
        }, delay);
        this.#timer.unref();
    }

    async #sync(due: DueSync, policy: SyncPolicy): Promise<ArtistSyncResult> {
        const { artist, mode } = due;
        const result = { artistId: artist.id, mode };
        const { signal } = this.#controller;

        await this.#store.reserve({ artist, mode, now: Date.now() });

        let page: ArtistPage;

        try {
            page = await this.#pages.read(artist.spotifyId, {
                signal,
                timeoutMs: policy.timeoutMs,
            });
        } catch (error) {
            // A response from Spotify still counts, even if it arrived during shutdown.
            if (signal.aborted && !(error instanceof ArtistPageHttpError)) {
                await this.#store.release(artist, mode);

                return { ...result, status: "skipped" };
            }

            this.#unusablePages =
                error instanceof ArtistPageContentError
                    ? this.#unusablePages + 1
                    : 0;

            // One unusable page only affects its own artist, who is already due again tomorrow.
            if (
                !(error instanceof ArtistPageContentError) ||
                this.#unusablePages >= MAX_UNUSABLE_PAGES
            ) {
                await this.#store.pauseUntil(Date.now() + getCooldown(error));
            }

            return { ...result, error, status: "failed" };
        }

        this.#unusablePages = 0;

        // The owner can change an artist while their page is being read.
        const current = await this.#store.getArtist(artist.id);

        if (!isStillDue(current, due)) {
            return { ...result, status: "skipped" };
        }

        await this.#store.savePage({
            artist: current,
            capturedAt: Date.now(),
            mode,
            page,
        });

        const isUnmerged =
            page.mergedIntoId === undefined && !isEmpty(current.mergedIntoId);

        return {
            ...result,
            mergedIntoId: page.mergedIntoId,
            status: "saved",
            unmergedFromId: isUnmerged ? current.mergedIntoId : undefined,
        };
    }
}

const getCooldown = (error: unknown): number => {
    if (!(error instanceof ArtistPageHttpError)) {
        return ERROR_COOLDOWN_MS;
    }

    const minimum = [403, 429].includes(error.status)
        ? THROTTLE_COOLDOWN_MS
        : ERROR_COOLDOWN_MS;

    return Math.max(minimum, error.retryAfterMs ?? 0);
};

const isStillDue = (current: SyncArtist, due: DueSync) =>
    current.spotifyId === due.artist.spotifyId &&
    (due.mode === "names" ? isEmpty(current.displayName) : current.syncEnabled);

export { ArtistSyncJob };
export type { ArtistSyncResult };
