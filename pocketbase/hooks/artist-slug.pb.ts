import type * as ArtistSlug from "./artist-slug.js";
import type { SyncApp } from "./sync-app.js";

// Model hooks cover new artists from the API, names found by the sync job, and dashboard edits.
onRecordCreate((event) => {
    (require(__hooks + "/artist-slug.js") as typeof ArtistSlug).assignSlug(
        event.app as unknown as SyncApp,
        event.record as core.Record
    );
    event.next();
}, "artists");

onRecordUpdate((event) => {
    (require(__hooks + "/artist-slug.js") as typeof ArtistSlug).assignSlug(
        event.app as unknown as SyncApp,
        event.record as core.Record
    );
    event.next();
}, "artists");
