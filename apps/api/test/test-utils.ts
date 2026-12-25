import type { Response } from "express";
import { vi } from "vitest";
import type { DueArtist } from "../src/stories/story-store";

class TestUtils {
    // The SDK checks the JWT's expiry locally.
    static readonly TOKEN = `test.${Buffer.from(JSON.stringify({ exp: 4000000000 })).toString("base64url")}.test`;

    static createDueArtist(number: number): DueArtist {
        return {
            recordId: String(number).padStart(15, "0"),
            spotifyId: String(number).padStart(22, "0"),
            storiesId: undefined,
        };
    }

    static createResponse() {
        const json = vi.fn();
        const status = vi.fn();
        const value = { json, status };

        json.mockReturnValue(value);
        status.mockReturnValue(value);

        return { json, status, value: value as unknown as Response };
    }
}

export { TestUtils };
