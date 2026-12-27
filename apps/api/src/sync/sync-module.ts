import type { OnApplicationBootstrap, OnModuleDestroy } from "@nestjs/common";
import { Inject, Module } from "@nestjs/common";
import type { ArtistSyncResult } from "./artist-sync-job";
import { ArtistCache } from "../artists/artist-cache";
import { ArtistModule } from "../artists/artist-module";
import {
    ArtistPageClient,
    ArtistPageHttpError,
} from "../artists/artist-page-client";
import { logger } from "../logging/logger";
import { PocketbaseClient } from "../storage/pocketbase-client";
import { StorageModule } from "../storage/storage-module";
import { ArtistSyncJob } from "./artist-sync-job";
import { ArtistSyncStore } from "./artist-sync-store";

@Module({
    imports: [ArtistModule, StorageModule],
    providers: [
        {
            inject: [PocketbaseClient],
            provide: ArtistSyncJob,
            useFactory: (client: PocketbaseClient) =>
                new ArtistSyncJob({
                    pages: new ArtistPageClient(),
                    store: new ArtistSyncStore(client),
                }),
        },
    ],
})
class SyncModule implements OnApplicationBootstrap, OnModuleDestroy {
    readonly #artistCache: ArtistCache;

    readonly #artistSyncJob: ArtistSyncJob;

    constructor(
        @Inject(ArtistCache) artistCache: ArtistCache,
        @Inject(ArtistSyncJob) artistSyncJob: ArtistSyncJob
    ) {
        this.#artistCache = artistCache;
        this.#artistSyncJob = artistSyncJob;
    }

    /** Runs once every module is ready, so the job never competes with the first cache load. */
    onApplicationBootstrap() {
        this.#artistSyncJob.start({
            onError: (error) => {
                logger.error(
                    { err: error, event: "artist-sync.error" },
                    "Artist sync could not use Pocketbase"
                );
            },
            onResult: (result) => {
                logResult(result, this.#artistCache.coverage);
            },
        });
    }

    async onModuleDestroy() {
        await this.#artistSyncJob.stop();
    }
}

/** The Grafana dashboard in the observability repo reads these fields. */
const logResult = (
    result: ArtistSyncResult,
    coverage: ArtistCache["coverage"]
) => {
    const { error, ...rest } = result;
    const fields = { ...rest, coverage, event: `artist-sync.${result.status}` };

    if (result.status === "failed") {
        logger.warn(
            {
                ...fields,
                err: error,
                // Zero when there was no response, or the page couldn't be parsed.
                httpStatus:
                    error instanceof ArtistPageHttpError ? error.status : 0,
                // The logger leaves messages out of errors. Page errors never include page content.
                reason: String(error),
            },
            "Artist sync"
        );

        return;
    }

    logger.info(fields, "Artist sync");
};

export { SyncModule };
