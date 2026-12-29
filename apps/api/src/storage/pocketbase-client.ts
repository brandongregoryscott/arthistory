import type { RecordListOptions } from "pocketbase";
import Pocketbase, { ClientResponseError } from "pocketbase";
import type { PocketbaseConfig } from "../config";

type ReadAllOptions<TRecord> = {
    collection: string;
    /** A field with a different value in every row that `getFilter` matches. Rows are read in its order. */
    cursorField: Extract<keyof TRecord, string>;
    /** Has to leave out everything up to `cursor`, which is empty for the first page. */
    getFilter: (pb: Pocketbase, cursor: string) => string;
} & Pick<RecordListOptions, "expand" | "fields" | "signal">;

type FindFirstOptions = {
    collection: string;
    getFilter: (pb: Pocketbase) => string;
} & Pick<RecordListOptions, "fields" | "sort">;

/** Rows to ask for at a time when reading a whole collection. */
const PAGE_SIZE = 500;

class PocketbaseClient {
    readonly #client: Pocketbase;

    readonly #config: PocketbaseConfig;

    #authentication: Promise<unknown> | undefined;

    constructor(config: PocketbaseConfig) {
        this.#config = config;
        this.#client = new Pocketbase(config.url);
        // Shared server client: independent requests must not cancel each other.
        this.#client.autoCancellation(false);

        this.#client.beforeSend = (url, options) => {
            const timeoutSignal = AbortSignal.timeout(10000);

            return {
                options: {
                    ...options,
                    signal:
                        options.signal == null
                            ? timeoutSignal
                            : AbortSignal.any([options.signal, timeoutSignal]),
                },
                url,
            };
        };
    }

    get origin() {
        return new URL(this.#config.url).origin;
    }

    async findFirst<TRecord>(
        options: FindFirstOptions
    ): Promise<TRecord | undefined> {
        const { collection, getFilter, ...listOptions } = options;
        const { items } = await this.run((pb) =>
            pb.collection(collection).getList<TRecord>(1, 1, {
                ...listOptions,
                filter: getFilter(pb),
                skipTotal: true,
            })
        );

        return items[0];
    }

    /** Every matching row, a page at a time. Continues from the last row, so changes in between never shift the pages. */
    async *readAll<TRecord>(
        options: ReadAllOptions<TRecord>
    ): AsyncGenerator<TRecord> {
        const { collection, cursorField, getFilter, ...listOptions } = options;
        let cursor = "";

        while (true) {
            const { items } = await this.run((pb) =>
                pb.collection(collection).getList<TRecord>(1, PAGE_SIZE, {
                    ...listOptions,
                    filter: getFilter(pb, cursor),
                    skipTotal: true,
                    sort: cursorField,
                })
            );

            for (const record of items) {
                const next = String(record[cursorField]);

                if (next <= cursor) {
                    throw new Error(
                        `Pocketbase pagination did not advance in ${collection}.`
                    );
                }

                cursor = next;
                yield record;
            }

            if (items.length < PAGE_SIZE) {
                return;
            }
        }
    }

    async run<T>(operation: (pb: Pocketbase) => Promise<T>): Promise<T> {
        await this.#authenticate();

        try {
            return await operation(this.#client);
        } catch (error) {
            // Retry only explicit auth rejection, never ambiguous transport failures.
            if (
                !(error instanceof ClientResponseError) ||
                error.status !== 401
            ) {
                throw error;
            }

            this.#client.authStore.clear();
            await this.#authenticate();

            return operation(this.#client);
        }
    }

    async #authenticate() {
        if (this.#client.authStore.isValid) {
            return;
        }

        this.#authentication ??= this.#client
            .collection("_superusers")
            .authWithPassword(this.#config.email, this.#config.password)
            .finally(() => {
                this.#authentication = undefined;
            });
        await this.#authentication;
    }
}

export { PAGE_SIZE, PocketbaseClient };
