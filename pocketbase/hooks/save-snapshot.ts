import type { SongSnapshot } from "@repo/common";
import type { PageResult } from "./read-artist-name.js";
import type { DataRecord, SyncApp } from "./sync-app.js";
import { MISSING_METRIC } from "./missing-metric.js";
import { syncDates } from "./sync-dates.js";

const saveSnapshot = (
    app: SyncApp,
    artist: DataRecord,
    page: PageResult,
    now: number
) => {
    const week = syncDates.format(syncDates.monday(now));
    const [existing] = app.findRecordsByFilter(
        "snapshots",
        "artist = {:artist} && weekStart = {:week}",
        "",
        1,
        0,
        { artist: artist.id, week }
    );
    const previousCapture =
        existing == null ? NaN : Date.parse(existing.getString("capturedAt"));

    if (previousCapture > now) {
        return previousCapture;
    }

    const row =
        existing ??
        new Record(
            app.findCollectionByNameOrId("snapshots") as core.Collection
        );

    row.set("artist", artist.id);
    row.set("weekStart", week);
    row.set("capturedAt", syncDates.format(now));

    for (const key of [
        "followers",
        "monthlyListeners",
        "popularity",
    ] as const) {
        row.set(key, page.metrics?.[key] ?? MISSING_METRIC);
    }

    row.set("source", "spotify-public-page");
    app.save(row);
    saveSongSnapshots(app, artist.id, page.songs ?? [], week, now);

    return now;
};

const saveSongSnapshots = (
    app: SyncApp,
    artistId: string,
    songs: SongSnapshot[],
    week: string,
    now: number
) => {
    // Replace this capture's observations atomically with the artist snapshot.
    // Keep song identities and all earlier weeks even when tracks leave the page.
    const previous = app.findRecordsByFilter(
        "song_snapshots",
        "artist = {:artist} && weekStart = {:week}",
        "",
        0,
        0,
        { artist: artistId, week }
    );

    for (const row of previous) {
        app.delete(row);
    }

    for (const observation of songs) {
        const [existing] = app.findRecordsByFilter(
            "songs",
            "spotifyId = {:id}",
            "",
            1,
            0,
            { id: observation.spotifyId }
        );
        const song =
            existing ??
            new Record(
                app.findCollectionByNameOrId("songs") as core.Collection
            );

        song.set("spotifyId", observation.spotifyId);
        song.set("name", observation.name);
        app.save(song);

        const row = new Record(
            app.findCollectionByNameOrId("song_snapshots") as core.Collection
        );

        row.set("artist", artistId);
        row.set("song", song.id);
        row.set("name", observation.name);
        row.set("weekStart", week);
        row.set("capturedAt", syncDates.format(now));
        row.set("listenCount", observation.listenCount ?? MISSING_METRIC);
        row.set("source", "spotify-public-page");
        app.save(row);
    }
};

export { saveSnapshot };
