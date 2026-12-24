import type { Response } from "express";
import { vi } from "vitest";
import type { DueArtist } from "../src/stories/story-store";

// The SDK checks the JWT's expiry locally.
const TOKEN = `test.${Buffer.from(JSON.stringify({ exp: 4000000000 })).toString("base64url")}.test`;

const createDueArtist = (number: number): DueArtist => ({
    recordId: String(number).padStart(15, "0"),
    spotifyId: String(number).padStart(22, "0"),
    storiesId: undefined,
});

const createResponse = () => {
    const json = vi.fn();
    const status = vi.fn();
    const value = { json, status };

    json.mockReturnValue(value);
    status.mockReturnValue(value);

    return { json, status, value: value as unknown as Response };
};

export { createDueArtist, createResponse, TOKEN };
