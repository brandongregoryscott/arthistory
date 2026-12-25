import { afterEach, describe, expect, it, vi } from "vitest";
import { WebShell } from "./web-shell";

const LAST_MODIFIED = "Fri, 25 Dec 2026 01:11:46 GMT";

describe("WebShell", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    const stubFetch = () => {
        const fetch = vi.fn<typeof globalThis.fetch>();

        vi.stubGlobal("fetch", fetch);

        return fetch;
    };

    it("asks whether the page changed and reuses it when it hasn't", async () => {
        const fetch = stubFetch();
        const shell = new WebShell({ webUrl: "https://example.com" });

        fetch.mockResolvedValueOnce(
            new Response("<html>v1</html>", {
                headers: { "Last-Modified": LAST_MODIFIED },
            })
        );
        fetch.mockResolvedValueOnce(new Response(null, { status: 304 }));

        await expect(shell.read(vi.fn())).resolves.toBe("<html>v1</html>");
        await expect(shell.read(vi.fn())).resolves.toBe("<html>v1</html>");
        expect(fetch).toHaveBeenLastCalledWith(
            new URL("https://example.com/index.html"),
            expect.objectContaining({
                headers: { "If-Modified-Since": LAST_MODIFIED },
            })
        );
    });

    it("reports a failure and falls back to the last page it read", async () => {
        const fetch = stubFetch();
        const shell = new WebShell({ webUrl: "https://example.com" });

        fetch.mockResolvedValueOnce(new Response("<html>v1</html>"));
        fetch.mockResolvedValueOnce(new Response("down", { status: 503 }));
        fetch.mockRejectedValueOnce(new Error("offline"));

        const onError = vi.fn();

        await shell.read(onError);
        expect(onError).not.toHaveBeenCalled();

        await expect(shell.read(onError)).resolves.toBe("<html>v1</html>");
        expect(onError).toHaveBeenLastCalledWith(
            new Error("Web app page returned HTTP 503.")
        );

        await expect(shell.read(onError)).resolves.toBe("<html>v1</html>");
        expect(onError).toHaveBeenLastCalledWith(new Error("offline"));
    });

    it("fails without a page to fall back to", async () => {
        const fetch = stubFetch();
        const shell = new WebShell({ webUrl: "https://example.com" });

        fetch.mockResolvedValueOnce(new Response("down", { status: 503 }));

        await expect(shell.read(vi.fn())).rejects.toThrow("HTTP 503");
    });
});
