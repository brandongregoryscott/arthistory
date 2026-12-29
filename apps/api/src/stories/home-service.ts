import type { Home } from "@repo/common";
import { getRecentCutoff, selectHome } from "@repo/common";
import type { StoryStore } from "./story-store";

type HomeServiceOptions = {
    /** Who a merged artist is now part of. Everyone else is themselves. */
    findCurrentId: (id: string) => string;
    storyStore: Pick<StoryStore, "addCurves" | "listCandidates">;
};

const CACHE_MS = 5 * 60 * 1000;

class HomeService {
    readonly #findCurrentId: HomeServiceOptions["findCurrentId"];

    readonly #storyStore: HomeServiceOptions["storyStore"];

    #expiresAt = 0;

    #home: Promise<Home> | undefined;

    constructor(options: HomeServiceOptions) {
        this.#findCurrentId = options.findCurrentId;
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
        const candidates =
            await this.#storyStore.listCandidates(getRecentCutoff());

        // Even if who they're now part of isn't a candidate yet, since a merged artist's link leads there.
        const current = candidates.filter(
            ({ id }) => this.#findCurrentId(id) === id
        );

        return this.#storyStore.addCurves(selectHome(current));
    }
}

export { HomeService };
