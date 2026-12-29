import type { Artist, Home } from "@repo/common";
import { getRecentCutoff, selectHome } from "@repo/common";
import type { StoryStore } from "./story-store";

type HomeServiceOptions = {
    listArtists: (ids: string[]) => Record<string, Artist>;
    storyStore: Pick<StoryStore, "addCurves" | "listCandidates">;
};

const CACHE_MS = 5 * 60 * 1000;

class HomeService {
    readonly #listArtists: HomeServiceOptions["listArtists"];

    readonly #storyStore: HomeServiceOptions["storyStore"];

    #expiresAt = 0;

    #home: Promise<Home> | undefined;

    constructor(options: HomeServiceOptions) {
        this.#listArtists = options.listArtists;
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

        const artists = this.#listArtists(candidates.map(({ id }) => id));
        // A merged artist lists as the one they're now part of, who has a place of their own.
        const current = candidates.filter(
            ({ id }) => (artists[id]?.id ?? id) === id
        );

        return this.#storyStore.addCurves(selectHome(current));
    }
}

export { HomeService };
