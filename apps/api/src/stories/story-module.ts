import type { OnApplicationBootstrap, OnModuleDestroy } from "@nestjs/common";
import { Inject, Module } from "@nestjs/common";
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
    imports: [SnapshotModule, StorageModule],
    providers: [
        {
            inject: [PocketbaseClient],
            provide: StoryStore,
            useFactory: (client: PocketbaseClient) =>
                new StoryStore({ client }),
        },
        {
            inject: [StoryStore],
            provide: HomeService,
            useFactory: (storyStore: StoryStore) =>
                new HomeService({ storyStore }),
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
    readonly #storyJob: StoryJob;

    constructor(@Inject(StoryJob) storyJob: StoryJob) {
        this.#storyJob = storyJob;
    }

    /** Runs once every module is ready, so the job never competes with the first cache load. */
    onApplicationBootstrap() {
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
        this.#storyJob.stop();
    }
}

export { StoryModule };
