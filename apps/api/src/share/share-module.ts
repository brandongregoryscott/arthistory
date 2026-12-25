import { Module } from "@nestjs/common";
import { ArtistCache } from "../artists/artist-cache";
import { ArtistModule } from "../artists/artist-module";
import { config } from "../config";
import { ArtistSnapshotStore } from "../snapshots/artist-snapshot-store";
import { SnapshotModule } from "../snapshots/snapshot-module";
import { ShareController } from "./share-controller";
import { ShareService } from "./share-service";
import { WebShell } from "./web-shell";

@Module({
    controllers: [ShareController],
    imports: [ArtistModule, SnapshotModule],
    providers: [
        {
            provide: WebShell,
            useFactory: () => new WebShell({ webUrl: config.WEB_URL }),
        },
        {
            inject: [ArtistCache, ArtistSnapshotStore, WebShell],
            provide: ShareService,
            useFactory: (
                artistCache: ArtistCache,
                artistSnapshotStore: ArtistSnapshotStore,
                webShell: WebShell
            ) =>
                new ShareService({
                    findArtistBySlug: (slug) => artistCache.findBySlug(slug),
                    listArtists: (ids) => artistCache.list(ids),
                    listSnapshots: (id) =>
                        artistSnapshotStore.list({
                            ids: [id],
                            resolution: "weekly",
                        }),
                    readShell: (onError) => webShell.read(onError),
                    webUrl: config.WEB_URL,
                }),
        },
    ],
})
class ShareModule {}

export { ShareModule };
