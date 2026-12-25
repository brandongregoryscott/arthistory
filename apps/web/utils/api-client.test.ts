import { isNotFoundError } from "@repo/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClient } from "./api-client";

describe("ApiClient", () => {
    const fetch = vi.fn<typeof globalThis.fetch>();

    beforeEach(() => vi.stubGlobal("fetch", fetch));

    afterEach(() => {
        vi.unstubAllGlobals();
        fetch.mockReset();
    });

    const getPath = () => {
        const { pathname, search } = new URL(String(fetch.mock.calls[0]?.[0]));

        return `${pathname}${search}`;
    };

    it("fills in the route and returns the data", async () => {
        fetch.mockResolvedValue(Response.json({ data: [1], error: null }));

        await expect(
            ApiClient.get({
                params: { slug: "a/b $&" },
                query: { name: "Mon Leiden" },
                route: "/artists/slugs/:slug",
            })
        ).resolves.toEqual([1]);
        expect(getPath()).toBe("/artists/slugs/a%2Fb%20%24%26?name=Mon+Leiden");
    });

    it("sends POST requests without a body", async () => {
        fetch.mockResolvedValue(Response.json({ data: {}, error: null }));

        await ApiClient.post({
            params: { id: "1" },
            route: "/artists/:id/request",
        });

        expect(getPath()).toBe("/artists/1/request");
        expect(fetch.mock.calls[0]?.[1]).toEqual({ method: "POST" });
    });

    it("throws the API's errors so they can be told apart", async () => {
        fetch.mockResolvedValue(
            Response.json(
                {
                    data: null,
                    error: { message: "Not here.", name: "ERROR_NOT_FOUND" },
                },
                { status: 404 }
            )
        );

        const error: unknown = await ApiClient.get({ route: "/home" }).catch(
            (error: unknown) => error
        );

        expect(error).toBeInstanceOf(Error);
        expect(error).toMatchObject({ message: "Not here." });
        expect(isNotFoundError(error)).toBe(true);
    });

    it.each([502, 200])(
        "throws a readable error for an HTML page sent with status %d",
        async (status) => {
            fetch.mockResolvedValue(
                new Response("<html>Bad gateway</html>", { status })
            );

            await expect(ApiClient.get({ route: "/home" })).rejects.toThrow(
                `The API returned HTTP ${status}.`
            );
        }
    );
});
