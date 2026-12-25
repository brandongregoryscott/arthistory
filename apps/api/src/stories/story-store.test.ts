import type { Home } from "@repo/common";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TestUtils } from "../../test/test-utils";
import { PocketBaseClient } from "../storage/pocket-base-client";
import { StoryStore } from "./story-store";

const NOW = Date.UTC(2026, 11, 24);

const EMPTY_HOME: Home = { featured: null, shelves: [] };

const config = {
    email: "owner@example.com",
    password: "test-password",
    url: "http://pocketbase.invalid",
};

describe("StoryStore", () => {
    afterEach(() => vi.unstubAllGlobals());

    const remote = (items: unknown[] = []) => {
        const calls: Array<{ method: string; url: string }> = [];

        vi.stubGlobal(
            "fetch",
            vi.fn(async (url: string, options: RequestInit) => {
                if (url.includes("auth-with-password")) {
                    return Response.json({
                        record: { id: "owner" },
                        token: TestUtils.TOKEN,
                    });
                }

                calls.push({ method: options.method ?? "GET", url });

                return Response.json({ items });
            })
        );

        return calls;
    };

    it("finds the row to replace in PocketBase's single-record expand", async () => {
        const { recordId, spotifyId } = TestUtils.createDueArtist(1);

        remote([
            {
                expand: { artist_stories_via_artist: { id: "existing" } },
                id: recordId,
                spotifyId,
            },
            {
                id: TestUtils.createDueArtist(2).recordId,
                spotifyId: TestUtils.createDueArtist(2).spotifyId,
            },
        ]);

        const store = new StoryStore({
            client: new PocketBaseClient(config),
        });

        expect(await store.listDue("")).toStrictEqual([
            { ...TestUtils.createDueArtist(1), storiesId: "existing" },
            TestUtils.createDueArtist(2),
        ]);
    });

    it("creates a row for a new artist and replaces an existing one", async () => {
        const calls = remote();
        const store = new StoryStore({
            client: new PocketBaseClient(config),
        });
        const options = {
            computedAt: NOW,
            curve: [],
            stories: [],
            summary: undefined,
        };

        await store.save({ ...options, artist: TestUtils.createDueArtist(1) });
        await store.save({
            ...options,
            artist: {
                ...TestUtils.createDueArtist(1),
                storiesId: "existing-row",
            },
        });

        expect(calls.map((call) => call.method)).toStrictEqual([
            "POST",
            "PATCH",
        ]);
        expect(calls[1]?.url).toContain("/records/existing-row");
    });

    it("skips the curve lookup when nobody qualifies", async () => {
        const calls = remote();
        const store = new StoryStore({
            client: new PocketBaseClient(config),
        });

        expect(await store.addCurves(EMPTY_HOME)).toStrictEqual(EMPTY_HOME);
        expect(calls).toHaveLength(0);
    });
});
