import type { OnApplicationBootstrap, OnModuleDestroy } from "@nestjs/common";
import { Inject, Module } from "@nestjs/common";
import { ArtistCache } from "../artists/artist-cache";
import { ArtistModule } from "../artists/artist-module";
import { logger } from "../logging/logger";
import { ArtistSnapshotStore } from "../snapshots/artist-snapshot-store";
import { SnapshotModule } from "../snapshots/snapshot-module";
import { PocketbaseClient } from "../storage/pocketbase-client";
import { StorageModule } from "../storage/storage-module";
import { HomeController } from "./home-controller";
import { HomeService } from "./home-service";
import { StoryJob } from "./story-job";
import { StoryStore } from "./story-store";

@Module({
    controllers: [HomeController],
    imports: [ArtistModule, SnapshotModule, StorageModule],
    providers: [
        {
            inject: [PocketbaseClient],
            provide: StoryStore,
            useFactory: (client: PocketbaseClient) =>
                new StoryStore({ client }),
        },
        {
            inject: [ArtistCache, StoryStore],
            provide: HomeService,
            useFactory: (artistCache: ArtistCache, storyStore: StoryStore) =>
                new HomeService({
                    findCurrentId: (id) => artistCache.findCurrentId(id),
                    storyStore,
                }),
        },
        {
            inject: [ArtistSnapshotStore, StoryStore],
            provide: StoryJob,
            useFactory: (
                snapshotStore: ArtistSnapshotStore,
                storyStore: StoryStore
            ) => new StoryJob({ snapshotStore, storyStore }),
        },
    ],
})
class StoryModule implements OnApplicationBootstrap, OnModuleDestroy {
    readonly #homeService: HomeService;

    readonly #storyJob: StoryJob;

    constructor(
        @Inject(HomeService) homeService: HomeService,
        @Inject(StoryJob) storyJob: StoryJob
    ) {
        this.#homeService = homeService;
        this.#storyJob = storyJob;
    }

    /** Runs once every module is ready, so the job never competes with the first cache load. */
    onApplicationBootstrap() {
        this.#homeService.start((error) => {
            logger.error(
                { err: error, event: "home.refresh-failed" },
                "Home page refresh failed"
            );
        });

        this.#storyJob.start({
            onError: (error) => {
                logger.error(
                    { err: error, event: "stories.failed" },
                    "Artist stories failed"
                );
            },
            onFinish: (result) => {
                if (result.saved > 0) {
                    logger.info(
                        { ...result, event: "stories.saved" },
                        "Artist stories saved"
                    );
                }
            },
        });
    }

    onModuleDestroy() {
        this.#homeService.stop();
        this.#storyJob.stop();
    }
}

export { StoryModule };
