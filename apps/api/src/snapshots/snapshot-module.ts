import { Module } from "@nestjs/common";
import { PocketbaseClient } from "../storage/pocketbase-client";
import { StorageModule } from "../storage/storage-module";
import { ArtistSnapshotStore } from "./artist-snapshot-store";
import { SongSnapshotStore } from "./song-snapshot-store";

@Module({
    exports: [ArtistSnapshotStore, SongSnapshotStore],
    imports: [StorageModule],
    providers: [
        {
            inject: [PocketbaseClient],
            provide: ArtistSnapshotStore,
            useFactory: (client: PocketbaseClient) =>
                new ArtistSnapshotStore({ client }),
        },
        {
            inject: [PocketbaseClient],
            provide: SongSnapshotStore,
            useFactory: (client: PocketbaseClient) =>
                new SongSnapshotStore({ client }),
        },
    ],
})
class SnapshotModule {}

export { SnapshotModule };
