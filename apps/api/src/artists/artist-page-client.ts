import { SpotifyUtils } from "@repo/common";
import type { ArtistPage } from "./parse-artist-page";
import {
    ArtistPageContentError,
    MAX_ARTIST_PAGE_BYTES,
    parseArtistPage,
} from "./parse-artist-page";

type PageHttpErrorOptions = { retryAfterMs: null | number; status: number };

type ReadPageOptions = { signal?: AbortSignal; timeoutMs?: number };

const REQUEST_TIMEOUT_MS = 15000;

class ArtistPageClient {
    async read(
        input: string,
        options: ReadPageOptions = {}
    ): Promise<ArtistPage> {
        const { signal, timeoutMs = REQUEST_TIMEOUT_MS } = options;
        const timeoutSignal = AbortSignal.timeout(timeoutMs);
        const id = parseSpotifyArtistId(input);
        const response = await fetch(SpotifyUtils.getArtistUrl(id), {
            headers: { "Accept-Language": "en-US,en;q=0.9" },
            redirect: "manual",
            signal:
                signal === undefined
                    ? timeoutSignal
                    : AbortSignal.any([signal, timeoutSignal]),
        });

        if (!response.ok) {
            await response.body?.cancel();
            throw new ArtistPageHttpError({
                retryAfterMs: parseRetryAfter(
                    response.headers.get("retry-after")
                ),
                status: response.status,
            });
        }

        if (
            response.headers
                .get("content-type")
                ?.toLowerCase()
                .includes("text/html") !== true
        ) {
            await response.body?.cancel();
            throw new ArtistPageContentError(
                "Artist page response must be HTML."
            );
        }

        return parseArtistPage(await readPageBody(response), id);
    }
}

class ArtistPageHttpError extends Error {
    readonly retryAfterMs: null | number;

    readonly status: number;

    static {
        // V8 writes the stack's header before the constructor body runs, and the logger drops
        // stacks whose header doesn't match the name.
        this.prototype.name = "ArtistPageHttpError";
    }

    constructor(options: PageHttpErrorOptions) {
        const { retryAfterMs, status } = options;

        super(`Artist page returned HTTP ${status}.`);
        this.retryAfterMs = retryAfterMs;
        this.status = status;
    }
}

const parseSpotifyArtistId = (input: string): string => {
    const id = SpotifyUtils.isId(input)
        ? input
        : SpotifyUtils.parseArtistLink(input);

    if (id === undefined) {
        throw new Error("Provide a Spotify artist ID or HTTPS artist URL.");
    }

    return id;
};

const readPageBody = async (response: Response) => {
    const declaredSize = parseInt(
        response.headers.get("content-length") ?? "",
        10
    );

    if (declaredSize > MAX_ARTIST_PAGE_BYTES) {
        await response.body?.cancel();
        throw new ArtistPageContentError(
            "Artist page exceeds the response size limit."
        );
    }

    const reader = response.body?.getReader();

    if (reader == null) {
        throw new ArtistPageContentError("Artist page response is empty.");
    }

    const decoder = new TextDecoder();
    let bytes = 0;
    let html = "";

    try {
        while (true) {
            const { done, value } = await reader.read();

            if (done) {
                return html + decoder.decode();
            }

            bytes += value.byteLength;

            if (bytes > MAX_ARTIST_PAGE_BYTES) {
                await reader.cancel();
                throw new ArtistPageContentError(
                    "Artist page exceeds the response size limit."
                );
            }

            html += decoder.decode(value, { stream: true });
        }
    } finally {
        reader.releaseLock();
    }
};

const parseRetryAfter = (value: null | string): null | number => {
    if (value == null) {
        return null;
    }

    const delay = /^\d+$/.test(value)
        ? parseInt(value, 10) * 1000
        : Date.parse(value) - Date.now();

    return Number.isSafeInteger(delay) ? Math.max(0, delay) : null;
};

export { ArtistPageClient, ArtistPageHttpError, parseSpotifyArtistId };
