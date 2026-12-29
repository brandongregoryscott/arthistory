import type { PocketbaseClient } from "../storage/pocketbase-client";
import type { ArtistRecord } from "./artist-record";
import type { IndexLimits } from "./artist-search-index";
import { ARTIST_RECORD_FIELDS } from "./artist-record";
import { ArtistSearchIndex } from "./artist-search-index";

type CacheOptions = {
    client: PocketbaseClient;
    limits?: IndexLimits;
    refreshMs?: number;
};

const DEFAULT_REFRESH_MS = 60000;

class ArtistCache {
    readonly #client: PocketbaseClient;

    readonly #limits: IndexLimits;

    readonly #refreshMs: number;

    #controller: AbortController | undefined;

    #index: ArtistSearchIndex | undefined;

    #refreshing: Promise<void> | undefined;

    #savedDuringRefresh: ArtistRecord[] = [];

    #timer: ReturnType<typeof setInterval> | undefined;

    constructor(options: CacheOptions) {
        this.#client = options.client;
        this.#limits = options.limits ?? {};
        this.#refreshMs = options.refreshMs ?? DEFAULT_REFRESH_MS;

        if (!Number.isSafeInteger(this.#refreshMs) || this.#refreshMs < 1) {
            throw new Error(
                "Artist cache refresh interval must be a positive integer."
            );
        }
    }

    get coverage() {
        return this.#readyIndex().coverage;
    }

    findBySlug(slug: string) {
        return this.#readyIndex().findBySlug(slug);
    }

    /** Old links and saved comparisons can still have a merged artist's ID. */
    findCurrentId(id: string): string {
        return this.list([id])[id]?.id ?? id;
    }

    list(ids: string[]) {
        return this.#readyIndex().list(ids);
    }

    refresh(): Promise<void> {
        this.#refreshing ??= this.#rebuild().finally(() => {
            this.#refreshing = undefined;
        });

        return this.#refreshing;
    }

    /** Shows a stored change right away, instead of after the next refresh. */
    save(record: ArtistRecord) {
        this.#readyIndex().save(record);

        // The refresh may have read past this artist already.
        if (this.#refreshing != null) {
            this.#savedDuringRefresh.push(record);
        }
    }

    search(query: string) {
        return this.#readyIndex().search(query);
    }

    async start(onError: (error: unknown) => void) {
        await this.refresh();

        if (this.#timer != null) {
            return;
        }

        this.#timer = setInterval(() => {
            if (this.#refreshing == null) {
                void this.refresh().catch(onError);
            }
        }, this.#refreshMs);
        this.#timer.unref();
    }

    stop() {
        if (this.#timer != null) {
            clearInterval(this.#timer);
        }

        this.#timer = undefined;
        this.#controller?.abort();
    }

    #readyIndex() {
        if (this.#index == null) {
            throw new Error("Artist cache is not initialized.");
        }

        return this.#index;
    }

    async #rebuild() {
        const controller = new AbortController();

        this.#controller = controller;
        this.#savedDuringRefresh = [];

        const next = new ArtistSearchIndex(this.#limits);

        const artists = this.#client.readAll<ArtistRecord>({
            collection: "artists",
            cursorField: "id",
            fields: ARTIST_RECORD_FIELDS,
            getFilter: (pb, cursor) => pb.filter("id > {:cursor}", { cursor }),
            signal: controller.signal,
        });

        for await (const artist of artists) {
            next.add(artist);
        }

        const artistsWithHistory = this.#client.readAll<
            Pick<ArtistRecord, "id">
        >({
            collection: "artists",
            cursorField: "id",
            fields: "id",
            // Any matching back-relation is enough. Filtering its artist
            // field lets Pocketbase use the covering artist/week index.
            getFilter: (pb, cursor) =>
                pb.filter(
                    "id > {:cursor} && snapshots_via_artist.artist ?!= ''",
                    { cursor }
                ),
            signal: controller.signal,
        });

        for await (const artist of artistsWithHistory) {
            next.markHistory(artist.id);
        }

        for (const record of this.#savedDuringRefresh) {
            next.save(record);
        }

        next.finish();
        this.#index = next;
    }
}

export { ArtistCache };
