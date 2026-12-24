import type { Home } from "@repo/common";
import { MAX_STEP_MS, selectHome } from "@repo/common";
import type { StoryStore } from "./story-store";

type HomeServiceOptions = {
    storyStore: Pick<StoryStore, "addCurves" | "listCandidates">;
};

const CACHE_MS = 5 * 60 * 1000;

class HomeService {
    readonly #storyStore: HomeServiceOptions["storyStore"];

    #expiresAt = 0;

    #home: Promise<Home> | undefined;

    constructor(options: HomeServiceOptions) {
        this.#storyStore = options.storyStore;
    }

    /** Chosen again every few minutes, so artists who stop syncing drop off the recent shelves. */
    async get(): Promise<Home> {
        if (this.#home === undefined || Date.now() >= this.#expiresAt) {
            this.#expiresAt = Date.now() + CACHE_MS;
            this.#home = this.#select();
        }

        try {
            return await this.#home;
        } catch (error) {
            this.#home = undefined;

            throw error;
        }
    }

    async #select(): Promise<Home> {
        const candidates = await this.#storyStore.listCandidates(
            Date.now() - MAX_STEP_MS
        );

        return this.#storyStore.addCurves(selectHome(candidates));
    }
}

export { HomeService };
