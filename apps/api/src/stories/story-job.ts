import { getCurve, getStories, toHistoryPoints } from "@repo/common";
import { isEmpty } from "lodash-es";
import type { ArtistSnapshotStore } from "../snapshots/artist-snapshot-store";
import type { DueArtist, StoryStore } from "./story-store";

type StoryJobOptions = {
    intervalMs?: number;
    snapshotStore: Pick<ArtistSnapshotStore, "list">;
    storyStore: Pick<StoryStore, "listDue" | "save">;
};

type StoryJobResult = {
    failed: number;
    saved: number;
};

type StoryJobListeners = {
    onError: (error: unknown) => void;
    onFinish: (result: StoryJobResult) => void;
};

const DEFAULT_INTERVAL_MS = 60000;

/** Works out each artist's stories after a sync, so page visits never scan the snapshots. */
class StoryJob {
    readonly #intervalMs: number;

    readonly #snapshotStore: StoryJobOptions["snapshotStore"];

    readonly #storyStore: StoryJobOptions["storyStore"];

    #isStopped = false;

    #running: Promise<StoryJobResult> | undefined;

    #timer: ReturnType<typeof setInterval> | undefined;

    constructor(options: StoryJobOptions) {
        this.#intervalMs = options.intervalMs ?? DEFAULT_INTERVAL_MS;
        this.#snapshotStore = options.snapshotStore;
        this.#storyStore = options.storyStore;
    }

    /** Joins the current run if there is one. */
    run(onError: StoryJobListeners["onError"]): Promise<StoryJobResult> {
        this.#running ??= this.#saveDue(onError).finally(() => {
            this.#running = undefined;
        });

        return this.#running;
    }

    /** Returns right away: the first run covers every artist and takes minutes. */
    start(listeners: StoryJobListeners) {
        const { onError, onFinish } = listeners;

        const runIfIdle = () => {
            if (this.#running === undefined) {
                void this.run(onError).then(onFinish).catch(onError);
            }
        };

        this.#isStopped = false;
        this.#timer ??= setInterval(runIfIdle, this.#intervalMs).unref();
        runIfIdle();
    }

    stop() {
        clearInterval(this.#timer);
        this.#timer = undefined;
        this.#isStopped = true;
    }

    async #save(artist: DueArtist) {
        // Taken before reading, so a sync that lands in between is picked up next time.
        const computedAt = Date.now();
        const points = toHistoryPoints(
            await this.#snapshotStore.list({
                ids: [artist.spotifyId],
                resolution: "weekly",
            })
        );
        const [first] = points;
        const latest = points.at(-1);

        await this.#storyStore.save({
            artist,
            computedAt,
            curve: getCurve(points),
            stories: getStories(points),
            summary:
                first === undefined || latest === undefined
                    ? undefined
                    : {
                          firstTime: first.time,
                          followers: latest.followers,
                          time: latest.time,
                      },
        });
    }

    async #saveDue(
        onError: StoryJobListeners["onError"]
    ): Promise<StoryJobResult> {
        const result = { failed: 0, saved: 0 };
        let cursor = "";

        while (!this.#isStopped) {
            const artists = await this.#storyStore.listDue(cursor);

            if (isEmpty(artists)) {
                break;
            }

            for (const artist of artists) {
                if (this.#isStopped) {
                    break;
                }

                cursor = artist.recordId;

                // One bad history shouldn't hold up everyone after it.
                try {
                    await this.#save(artist);
                    result.saved += 1;
                } catch (error) {
                    result.failed += 1;
                    onError(error);
                }
            }
        }

        return result;
    }
}

export { StoryJob };
