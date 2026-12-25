import { artistCache } from "../artists/artist-service";
import { config } from "../config";
import { artistSnapshotStore } from "../snapshots";
import { ShareService } from "./share-service";
import { WebShell } from "./web-shell";

const webShell = new WebShell({ webUrl: config.WEB_URL });

const shareService = new ShareService({
    findArtistBySlug: (slug) => artistCache.findBySlug(slug),
    listArtists: (ids) => artistCache.list(ids),
    listSnapshots: (id) =>
        artistSnapshotStore.list({ ids: [id], resolution: "weekly" }),
    readShell: (onError) => webShell.read(onError),
    webUrl: config.WEB_URL,
});

export { shareService };
