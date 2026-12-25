import type { IncomingMessage, Server, ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { isEmpty } from "lodash-es";
import { createServer } from "node:http";
import { TestUtils } from "./test-utils";

type FakeRecord = { id: string } & Record<string, unknown>;

/** A Pocketbase server with just enough of its records API for the app to run against. */
class FakePocketbase {
    readonly #collections = new Map<string, FakeRecord[]>();

    readonly #server: Server;

    #failing: string | undefined;

    constructor() {
        this.#server = createServer((request, response) => {
            void this.#handle(request, response);
        });
    }

    get origin() {
        const { port } = this.#server.address() as AddressInfo;

        return `http://127.0.0.1:${port}`;
    }

    /** Makes every request for a collection fail, until it's called without one. */
    failOn(collection?: string) {
        this.#failing = collection;
    }

    find(collection: string, id: string) {
        return this.#list(collection).find((record) => record.id === id);
    }

    seed(collection: string, records: FakeRecord[]) {
        this.#collections.set(collection, structuredClone(records));
    }

    async start() {
        await new Promise<void>((resolve) =>
            this.#server.listen(0, "127.0.0.1", resolve)
        );
    }

    async stop() {
        this.#server.closeAllConnections();
        await new Promise<void>((resolve) =>
            this.#server.close(() => resolve())
        );
    }

    async #handle(request: IncomingMessage, response: ServerResponse) {
        const url = new URL(request.url ?? "/", this.origin);
        const [, collection = "", id = ""] =
            /^\/api\/collections\/([^/]+)\/(?:records\/?)?(.*)$/.exec(
                url.pathname
            ) ?? [];

        if (id === "auth-with-password") {
            send(response, 200, {
                record: { id: "owner" },
                token: TestUtils.TOKEN,
            });

            return;
        }

        if (collection === this.#failing) {
            send(response, 500, { message: "private-pocketbase-failure" });

            return;
        }

        if (request.method === "POST") {
            const records = this.#list(collection);
            const record = {
                ...(await readBody(request)),
                id: String(records.length + 1).padStart(15, "0"),
            };

            this.#collections.set(collection, [...records, record]);
            send(response, 200, record);

            return;
        }

        if (request.method === "PATCH") {
            const record = this.find(collection, id);

            Object.assign(record ?? {}, await readBody(request));
            send(response, record === undefined ? 404 : 200, record ?? {});

            return;
        }

        const filter = url.searchParams.get("filter") ?? "";

        send(response, 200, {
            items: this.#list(collection).filter((record) =>
                matches(record, filter)
            ),
            page: 1,
            perPage: 500,
            totalItems: -1,
            totalPages: -1,
        });
    }

    #list(collection: string) {
        return this.#collections.get(collection) ?? [];
    }
}

/** Understands the parts of the app's filters that decide which of the test records to return. */
const matches = (record: FakeRecord, filter: string) => {
    // The story job's query. It has its own tests, so it never finds work here.
    if (filter.includes("artist_stories_via_artist")) {
        return false;
    }

    const cursor = /\bid > ["']([^"']*)["']/.exec(filter)?.[1] ?? "";
    const ids = [...filter.matchAll(/\bspotifyId = ["']([^"']*)["']/g)].map(
        (match) => match[1]
    );
    const artist = /\bartist = ["']([^"']*)["']/.exec(filter)?.[1];

    return (
        record.id > cursor &&
        (isEmpty(ids) || ids.includes(String(record.spotifyId))) &&
        (artist === undefined || record.artist === artist) &&
        (!filter.includes("snapshots_via_artist") || record.hasHistory === true)
    );
};

const readBody = async (request: IncomingMessage) => {
    let body = "";

    for await (const chunk of request) {
        body += String(chunk);
    }

    return JSON.parse(body) as Record<string, unknown>;
};

const send = (response: ServerResponse, status: number, body: unknown) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(body));
};

export { FakePocketbase };
export type { FakeRecord };
