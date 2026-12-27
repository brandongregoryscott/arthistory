import type * as ArtistName from "./artist-name.js";

onRecordUpdateRequest((event) => {
    (require(__hooks + "/artist-name.js") as typeof ArtistName).stampOwnerName(
        event.record as core.Record,
        Date.now()
    );

    return event.next();
}, "artists");
