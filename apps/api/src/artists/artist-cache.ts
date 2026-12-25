import type { RecordModel } from "pocketbase";
import type { PocketbaseClient } from "../storage/pocketbase-client";
import type { ArtistRecord, IndexLimits } from "./artist-search-index";
import { PAGE_SIZE } from "../storage/pocketbase-client";
import {
    ARTIST_RECORD_FIELDS,
    ArtistSearchIndex,
    MAX_INDEX_ARTISTS,
} from "./artist-search-index";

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

    async *#pages(historyOnly: boolean, signal: AbortSignal) {
        let cursor = "";
        let count = 0;
        const maxArtists = this.#limits.maxArtists ?? MAX_INDEX_ARTISTS;

        while (true) {
            const result = await this.#client.run((pb) => {
                const filters = [pb.filter("id > {:cursor}", { cursor })];

                if (historyOnly) {
                    // Any matching back-relation is enough. Filtering its artist
                    // field lets Pocketbase use the covering artist/week index.
                    filters.push("snapshots_via_artist.artist ?!= ''");
                }

                return pb
                    .collection("artists")
                    .getList<RecordModel>(1, PAGE_SIZE, {
                        fields: historyOnly ? "id" : ARTIST_RECORD_FIELDS,
                        filter: filters.join(" && "),
                        signal,
                        skipTotal: true,
                        sort: "id",
                    });
            });

            for (const row of result.items) {
                if (row.id <= cursor || ++count > maxArtists) {
                    throw new Error(
                        "Artist cache pagination did not advance within its artist budget."
                    );
                }

                cursor = row.id;
                yield row;
            }

            if (result.items.length < PAGE_SIZE) {
                return;
            }
        }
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

        for await (const row of this.#pages(false, controller.signal)) {
            next.add(row as unknown as ArtistRecord);
        }

        for await (const row of this.#pages(true, controller.signal)) {
            next.markHistory(row.id);
        }

        for (const record of this.#savedDuringRefresh) {
            next.save(record);
        }

        next.finish();
        this.#index = next;
    }
}

export { ArtistCache };
