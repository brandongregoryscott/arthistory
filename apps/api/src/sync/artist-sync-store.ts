import type { BatchService } from "pocketbase";
import { DateUtils } from "@repo/common";
import { isEmpty } from "lodash-es";
import type { ArtistPage } from "../artists/parse-artist-page";
import type { PocketbaseClient } from "../storage/pocketbase-client";
import { MISSING_METRIC } from "../../../../pocketbase/hooks/missing-metric.js";
import { createPocketbaseRecordId } from "../utilities/create-pocketbase-record-id";

/** Artists without a name only need one looked up. The others get a weekly snapshot. */
type SyncMode = "names" | "snapshots";

type SyncArtist = {
    displayName: string;
    id: string;
    metadataSource: string;
    spotifyId: string;
    syncEnabled: boolean;
};

type SyncPolicy = {
    /** Zero when Spotify hasn't turned a request down recently. */
    cooldownUntil: number;
    enabledModes: SyncMode[];
    intervalMs: number;
    timeoutMs: number;
};

type SavePageOptions = {
    artist: SyncArtist;
    capturedAt: number;
    mode: SyncMode;
    page: ArtistPage;
};

type SettingsRecord = {
    enabled: boolean;
    namesBackfillEnabled: boolean;
    requestIntervalSeconds: number;
    requestTimeoutSeconds: number;
};

type StateRecord = { cooldownUntil: string; id: string };

type SongRecord = { id: string; name: string; spotifyId: string };

type StoredWeek = {
    snapshotId: string | undefined;
    songs: Map<string, SongRecord>;
    songSnapshotIds: string[];
};

const DAY_MS = 24 * 60 * 60 * 1000;

const ARTIST_FIELDS = "id,spotifyId,displayName,metadataSource,syncEnabled";

const GLOBAL_FILTER = "key = 'global'";

/** Names the owner set are never replaced. */
const PAGE_SOURCE = "spotify-public-page";

class ArtistSyncStore {
    readonly #client: PocketbaseClient;

    constructor(client: PocketbaseClient) {
        this.#client = client;
    }

    /** The artist who has waited longest, after any that visitors asked for. */
    async findDue(
        mode: SyncMode,
        now: number
    ): Promise<SyncArtist | undefined> {
        const { items } = await this.#client.run((pb) =>
            pb.collection("artists").getList<SyncArtist>(1, 1, {
                fields: ARTIST_FIELDS,
                filter: pb.filter(
                    mode === "names"
                        ? "displayName = '' && (metadataNextAttemptAt = '' || metadataNextAttemptAt <= {:now})"
                        : "syncEnabled = true && (nextAttemptAt = '' || nextAttemptAt <= {:now})",
                    { now: new Date(now) }
                ),
                skipTotal: true,
                sort:
                    mode === "names"
                        ? "metadataNextAttemptAt,id"
                        : "-prioritized,nextAttemptAt,id",
            })
        );

        return items[0];
    }

    async getArtist(id: string): Promise<SyncArtist> {
        return this.#client.run((pb) =>
            pb
                .collection("artists")
                .getOne<SyncArtist>(id, { fields: ARTIST_FIELDS })
        );
    }

    async getPolicy(): Promise<SyncPolicy> {
        const [settings, state] = await Promise.all([
            this.#client.run((pb) =>
                pb
                    .collection("sync_settings")
                    .getFirstListItem<SettingsRecord>(GLOBAL_FILTER)
            ),
            this.#getState(),
        ]);
        const enabledModes: SyncMode[] = [];

        if (settings.enabled) {
            enabledModes.push("snapshots");
        }

        if (settings.namesBackfillEnabled) {
            enabledModes.push("names");
        }

        return {
            cooldownUntil: isEmpty(state.cooldownUntil)
                ? 0
                : Date.parse(state.cooldownUntil),
            enabledModes,
            intervalMs: settings.requestIntervalSeconds * 1000,
            timeoutMs: settings.requestTimeoutSeconds * 1000,
        };
    }

    /** Stored rather than kept in memory, so a restart doesn't cut the pause short. */
    async pauseUntil(time: number): Promise<void> {
        const { id } = await this.#getState();

        await this.#client.run((pb) =>
            pb
                .collection("sync_state")
                .update(id, { cooldownUntil: toIsoString(time) })
        );
    }

    /** Moves the artist's next attempt to tomorrow, so one who keeps failing can't hold up the rest. */
    async reserve(
        artist: SyncArtist,
        mode: SyncMode,
        now: number
    ): Promise<void> {
        const tomorrow = toIsoString(now + DAY_MS);

        await this.#client.run((pb) =>
            pb.collection("artists").update(
                artist.id,
                mode === "names"
                    ? { metadataNextAttemptAt: tomorrow }
                    : {
                          lastAttemptAt: toIsoString(now),
                          nextAttemptAt: tomorrow,
                      }
            )
        );
    }

    /** Saves everything in one transaction, so a failure never leaves part of a week behind. */
    async savePage(options: SavePageOptions): Promise<void> {
        const { artist, capturedAt, mode, page } = options;
        const changes = getNameChanges(options);

        if (mode === "names") {
            await this.#client.run((pb) =>
                pb.collection("artists").update(artist.id, changes)
            );

            return;
        }

        const weekStart = DateUtils.getWeekStart(capturedAt);
        const stored = await this.#readWeek(artist, page, weekStart);

        await this.#client.run((pb) => {
            const batch = pb.createBatch();

            addSnapshot(batch, options, stored);
            addSongs(batch, options, stored);
            batch.collection("artists").update(artist.id, {
                ...changes,
                lastSuccessAt: toIsoString(capturedAt),
                nextAttemptAt: toIsoString(weekStart + 7 * DAY_MS),
                // Only the first sync after a request goes ahead of other artists.
                prioritized: false,
            });

            return batch.send();
        });
    }

    async #getState(): Promise<StateRecord> {
        return this.#client.run((pb) =>
            pb
                .collection("sync_state")
                .getFirstListItem<StateRecord>(GLOBAL_FILTER)
        );
    }

    /** What's already saved, since an artist can be synced twice in a week. */
    async #readWeek(
        artist: SyncArtist,
        page: ArtistPage,
        weekStart: number
    ): Promise<StoredWeek> {
        const songIds = (page.songs ?? []).map((song) => song.spotifyId);

        const listWeek = (collection: string) =>
            this.#client.run((pb) =>
                pb.collection(collection).getFullList<{ id: string }>({
                    fields: "id",
                    filter: pb.filter(
                        "artist = {:artist} && weekStart = {:week}",
                        { artist: artist.id, week: new Date(weekStart) }
                    ),
                })
            );

        const [snapshots, songSnapshots, songs] = await Promise.all([
            listWeek("snapshots"),
            listWeek("song_snapshots"),
            isEmpty(songIds)
                ? []
                : this.#client.run((pb) =>
                      pb.collection("songs").getFullList<SongRecord>({
                          fields: "id,name,spotifyId",
                          filter: songIds
                              .map((id) =>
                                  pb.filter("spotifyId = {:id}", { id })
                              )
                              .join(" || "),
                      })
                  ),
        ]);

        return {
            snapshotId: snapshots[0]?.id,
            songs: new Map(songs.map((song) => [song.spotifyId, song])),
            songSnapshotIds: songSnapshots.map((row) => row.id),
        };
    }
}

const addSnapshot = (
    batch: BatchService,
    options: SavePageOptions,
    stored: StoredWeek
) => {
    const { metrics } = options.page;
    const row = {
        ...getReadingFields(options),
        followers: metrics.followers ?? MISSING_METRIC,
        monthlyListeners: metrics.monthlyListeners ?? MISSING_METRIC,
        popularity: metrics.popularity ?? MISSING_METRIC,
    };

    if (stored.snapshotId === undefined) {
        batch.collection("snapshots").create(row);
    } else {
        batch.collection("snapshots").update(stored.snapshotId, row);
    }
};

/** Replaces this week's songs. Earlier weeks stay, even for songs that are no longer on the page. */
const addSongs = (
    batch: BatchService,
    options: SavePageOptions,
    stored: StoredWeek
) => {
    for (const id of stored.songSnapshotIds) {
        batch.collection("song_snapshots").delete(id);
    }

    for (const { listenCount, name, spotifyId } of options.page.songs ?? []) {
        const existing = stored.songs.get(spotifyId);
        const songId = existing?.id ?? createPocketbaseRecordId();

        if (existing === undefined) {
            batch.collection("songs").create({ id: songId, name, spotifyId });
        } else if (existing.name !== name) {
            batch.collection("songs").update(songId, { name });
        }

        batch.collection("song_snapshots").create({
            ...getReadingFields(options),
            listenCount: listenCount ?? MISSING_METRIC,
            name,
            song: songId,
        });
    }
};

const getNameChanges = (options: SavePageOptions) => {
    const { artist, capturedAt, page } = options;

    return isEmpty(artist.displayName) || artist.metadataSource === PAGE_SOURCE
        ? {
              displayName: page.displayName,
              metadataNextAttemptAt: "",
              metadataSource: PAGE_SOURCE,
              metadataUpdatedAt: toIsoString(capturedAt),
          }
        : {};
};

const getReadingFields = (options: SavePageOptions) => {
    const { artist, capturedAt } = options;

    return {
        artist: artist.id,
        capturedAt: toIsoString(capturedAt),
        source: PAGE_SOURCE,
        weekStart: toIsoString(DateUtils.getWeekStart(capturedAt)),
    };
};

const toIsoString = (time: number) => new Date(time).toISOString();

export { ArtistSyncStore };
export type { SyncArtist, SyncMode, SyncPolicy };
