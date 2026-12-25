type WebShellOptions = {
    webUrl: string;
};

type CachedPage = {
    html: string;
    lastModified: null | string;
};

const REQUEST_TIMEOUT_MS = 5000;

/**
 * The web app's built index.html. Each deploy renames its assets and removes the old ones, so it's
 * checked for changes on every read rather than kept for a while.
 */
class WebShell {
    readonly #url: URL;

    #cached: CachedPage | undefined;

    constructor(options: WebShellOptions) {
        this.#url = new URL("/index.html", options.webUrl);
    }

    /** `onError` hears about failures that the last page it read covers for. */
    async read(onError: (error: unknown) => void): Promise<string> {
        const cached = this.#cached;

        try {
            const response = await fetch(this.#url, {
                headers:
                    cached?.lastModified == null
                        ? {}
                        : { "If-Modified-Since": cached.lastModified },
                signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            });

            if (response.status === 304 && cached !== undefined) {
                await response.body?.cancel();

                return cached.html;
            }

            if (!response.ok) {
                await response.body?.cancel();
                throw new Error(
                    `Web app page returned HTTP ${response.status}.`
                );
            }

            const html = await response.text();

            this.#cached = {
                html,
                lastModified: response.headers.get("last-modified"),
            };

            return html;
        } catch (error) {
            // Better than no page: it still loads unless a deploy has replaced the app since.
            if (cached !== undefined) {
                onError(error);

                return cached.html;
            }

            throw error;
        }
    }
}

export { WebShell };
