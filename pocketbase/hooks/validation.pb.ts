import type * as Validation from "./validation.js";

// Model hooks cover dashboard/API writes and internal save()/validate() calls.
// saveNoValidate() bypasses these checks and must not be used for application data.
onRecordValidate((event) => {
    (require(__hooks + "/validation.js") as typeof Validation).validateSnapshot(
        event.record as core.Record
    );
    event.next();
}, "snapshots");

onRecordValidate((event) => {
    (require(__hooks + "/validation.js") as typeof Validation).validateArtist(
        event.record as core.Record
    );
    event.next();
}, "artists");

onRecordValidate((event) => {
    (
        require(__hooks + "/validation.js") as typeof Validation
    ).validateSongSnapshot(event.record as core.Record);
    event.next();
}, "song_snapshots");
