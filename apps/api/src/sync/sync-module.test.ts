import { afterEach, describe, expect, it, vi } from "vitest";
import type { ArtistCache } from "../artists/artist-cache";
import type { ArtistSyncJob, ArtistSyncResult } from "./artist-sync-job";
import { ArtistPageHttpError } from "../artists/artist-page-client";
import { logger } from "../logging/logger";
import { SyncModule } from "./sync-module";

const COVERAGE = { artists: 3, named: 2, unresolved: 1 };

const RESULT = { artistId: "artist-record", mode: "names" } as const;

const report = (result: ArtistSyncResult) => {
    const start = vi.fn<ArtistSyncJob["start"]>();

    new SyncModule(
        { coverage: COVERAGE } as ArtistCache,
        { start } as unknown as ArtistSyncJob
    ).onApplicationBootstrap();
    start.mock.calls[0]?.[0].onResult(result);
};

// The Grafana dashboard in the observability repo reads these fields.
describe("artist sync logs", () => {
    afterEach(() => vi.restoreAllMocks());

    it("include the mode, status and name coverage", () => {
        const info = vi.spyOn(logger, "info");

        report({ ...RESULT, status: "saved" });

        expect(info).toHaveBeenCalledExactlyOnceWith(
            {
                ...RESULT,
                coverage: COVERAGE,
                event: "artist-sync.saved",
                status: "saved",
            },
            "Artist sync"
        );
    });

    it.each([
        {
            error: new ArtistPageHttpError({ retryAfterMs: null, status: 429 }),
            httpStatus: 429,
        },
        {
            error: new Error("Artist page is missing initialState."),
            httpStatus: 0,
        },
    ])("say why a page failed: $error.message", (testCase) => {
        const { error, httpStatus } = testCase;
        const warn = vi.spyOn(logger, "warn");

        report({ ...RESULT, error, status: "failed" });

        expect(warn).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                coverage: COVERAGE,
                httpStatus,
                reason: String(error),
                status: "failed",
            }),
            "Artist sync"
        );
    });
});
