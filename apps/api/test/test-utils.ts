import { vi } from "vitest";
import type { PocketbaseConfig } from "../src/config";
import type { DueArtist } from "../src/stories/story-store";

type RequestHandler = (
    url: string,
    options: RequestInit
) => Promise<Response> | Response;

class TestUtils {
    static readonly POCKETBASE_CONFIG: PocketbaseConfig = {
        email: "owner@example.com",
        password: "test-password",
        url: "http://pocketbase.invalid",
    };

    // The SDK checks the JWT's expiry locally.
    static readonly TOKEN = `test.${Buffer.from(JSON.stringify({ exp: 4000000000 })).toString("base64url")}.test`;

    static createDueArtist(number: number): DueArtist {
        return {
            recordId: String(number).padStart(15, "0"),
            spotifyId: String(number).padStart(22, "0"),
            storiesId: undefined,
        };
    }

    /** Signs in any Pocketbase client, and answers its other requests with `handle`. */
    static stubPocketbase(handle: RequestHandler) {
        const fetch = vi.fn(async (url: string, options: RequestInit) =>
            url.includes("auth-with-password")
                ? Response.json({
                      record: { id: "owner" },
                      token: TestUtils.TOKEN,
                  })
                : handle(url, options)
        );

        vi.stubGlobal("fetch", fetch);

        return fetch;
    }
}

export { TestUtils };
