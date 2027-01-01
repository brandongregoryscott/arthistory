import type { Home } from "@repo/common";
import { getRecentCutoff, selectHome } from "@repo/common";
import type { StoryStore } from "./story-store";

type HomeServiceOptions = {
    /** Who a merged artist is now part of. Everyone else is themselves. */
    findCurrentId: (id: string) => string;
    storyStore: Pick<StoryStore, "addCurves" | "listCandidates">;
};

const REFRESH_MS = 5 * 60 * 1000;

class HomeService {
    readonly #findCurrentId: HomeServiceOptions["findCurrentId"];

    readonly #storyStore: HomeServiceOptions["storyStore"];

    #home: Home | undefined;

    #refreshing: Promise<Home> | undefined;

    #timer: ReturnType<typeof setInterval> | undefined;

    constructor(options: HomeServiceOptions) {
        this.#findCurrentId = options.findCurrentId;
        this.#storyStore = options.storyStore;
    }

    /** The last page chosen, so visitors only wait when none has been chosen yet. */
    async get(): Promise<Home> {
        return this.#home ?? this.refresh();
    }

    /** Joins the current refresh if there is one. */
    refresh(): Promise<Home> {
        this.#refreshing ??= this.#select()
            .then((home) => (this.#home = home))
            .finally(() => {
                this.#refreshing = undefined;
            });

        return this.#refreshing;
    }

    /**
     * Chooses the page now and again every few minutes, so artists who stop syncing drop off the
     * recent shelves. Returns right away: choosing takes seconds with many artists.
     */
    start(onError: (error: unknown) => void) {
        const refresh = () => void this.refresh().catch(onError);

        this.#timer ??= setInterval(refresh, REFRESH_MS).unref();
        refresh();
    }

    stop() {
        clearInterval(this.#timer);
        this.#timer = undefined;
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
