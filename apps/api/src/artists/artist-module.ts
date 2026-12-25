import type { OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Inject, Module } from "@nestjs/common";
import { logger } from "../logging/logger";
import { ArtistSnapshotStore } from "../snapshots/artist-snapshot-store";
import { SnapshotModule } from "../snapshots/snapshot-module";
import { SongSnapshotStore } from "../snapshots/song-snapshot-store";
import { PocketbaseClient } from "../storage/pocketbase-client";
import { StorageModule } from "../storage/storage-module";
import { ArtistCache } from "./artist-cache";
import { ArtistController } from "./artist-controller";
import { ArtistRegistry } from "./artist-registry";
import { ArtistService } from "./artist-service";

@Module({
    controllers: [ArtistController],
    exports: [ArtistCache],
    imports: [SnapshotModule, StorageModule],
    providers: [
        {
            inject: [PocketbaseClient],
            provide: ArtistCache,
            useFactory: (client: PocketbaseClient) =>
                new ArtistCache({ client }),
        },
        {
            inject: [PocketbaseClient],
            provide: ArtistRegistry,
            useFactory: (client: PocketbaseClient) =>
                new ArtistRegistry({ client }),
        },
        {
            inject: [
                ArtistCache,
                ArtistRegistry,
                ArtistSnapshotStore,
                SongSnapshotStore,
            ],
            provide: ArtistService,
            useFactory: (
                artistCache: ArtistCache,
                artistRegistry: ArtistRegistry,
                artistSnapshotStore: ArtistSnapshotStore,
                songSnapshotStore: SongSnapshotStore
            ) =>
                new ArtistService({
                    artistCache,
                    artistRegistry,
                    artistSnapshotStore,
                    songSnapshotStore,
                }),
        },
    ],
})
class ArtistModule implements OnModuleDestroy, OnModuleInit {
    readonly #artistCache: ArtistCache;

    constructor(@Inject(ArtistCache) artistCache: ArtistCache) {
        this.#artistCache = artistCache;
    }

    onModuleDestroy() {
        this.#artistCache.stop();
    }

    /** Nest waits for this before listening, so no request finds the cache empty. */
    async onModuleInit() {
        await this.#artistCache.start((error) => {
            logger.error(
                { err: error, event: "artist-cache.refresh-failed" },
                "Artist cache refresh failed"
            );
        });
        logger.info(
            { ...this.#artistCache.coverage, event: "artist-cache.ready" },
            "Artist cache ready"
        );
    }
}

export { ArtistModule };
