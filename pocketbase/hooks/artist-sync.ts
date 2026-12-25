import type { PageResult } from "./read-artist-name.js";
import type { DataRecord, SyncApp } from "./sync-app.js";
import { saveSnapshot } from "./save-snapshot.js";
import { syncDates } from "./sync-dates.js";

type SyncDependencies = {
    now(): number;
    readPage(id: string, timeoutSeconds: number): PageResult;
    token(): string;
};

type Claim = {
    artistId: string;
    displayName: string;
    intervalMs: number;
    metadataUpdatedAt: string;
    spotifyId: string;
    timeoutSeconds: number;
    token: string;
};

type RunOptions = {
    app: SyncApp;
    dependencies: SyncDependencies;
    mode: "names" | "snapshots";
};

const DAY_MS = 24 * 60 * 60 * 1000;

const ERROR_COOLDOWN_MS = 5 * 60 * 1000;

const THROTTLE_COOLDOWN_MS = 60 * 60 * 1000;

const LEASE_GRACE_MS = 30000;

const tick = (app: SyncApp, dependencies: SyncDependencies) =>
    run({ app, dependencies, mode: "names" });

const collect = (app: SyncApp, dependencies: SyncDependencies) =>
    run({ app, dependencies, mode: "snapshots" });

const scheduled = (
    app: SyncApp,
    dependencies: SyncDependencies,
    firstMode?: RunOptions["mode"]
) => {
    const preferredMode =
        firstMode ??
        (Math.floor(dependencies.now() / 60000) % 2 === 0
            ? "snapshots"
            : "names");
    const first = preferredMode === "names" ? tick : collect;
    const second = first === collect ? tick : collect;
    const result = first(app, dependencies);

    return result.status === "idle" ? second(app, dependencies) : result;
};

const scheduledBatch = (
    app: SyncApp,
    dependencies: SyncDependencies,
    wait: (milliseconds: number) => void
) => {
    const settings = app.findFirstRecordByData(
        "sync_settings",
        "key",
        "global"
    );
    const maxArtists = Math.max(1, settings.getInt("maxArtistsPerTick"));
    const intervalMs = settings.getInt("requestIntervalSeconds") * 1000;
    const results = [];
    let preferredMode: RunOptions["mode"] | undefined;

    for (let attempt = 0; attempt < maxArtists; attempt += 1) {
        const result = scheduled(app, dependencies, preferredMode);

        if (result.status === "idle") {
            break;
        }

        results.push(result);
        preferredMode = result.mode === "names" ? "snapshots" : "names";

        if (
            result.status === "failed" ||
            result.status === "stale" ||
            attempt + 1 === maxArtists
        ) {
            break;
        }

        wait(intervalMs);
    }

    return results;
};

const stampOwnerName = (record: DataRecord, now: number) => {
    if (
        record.getString("displayName") ===
        record.original().getString("displayName")
    ) {
        return;
    }

    record.set("metadataSource", "owner");
    record.set("metadataUpdatedAt", syncDates.format(now));
};

const coverage = (app: SyncApp) => {
    const artists = app.countRecords("artists");
    const unresolved = app.countRecords(
        "artists",
        $dbx.hashExp({ displayName: "" })
    );

    return { artists, named: artists - unresolved, unresolved };
};

const run = (options: RunOptions) => {
    const { app, dependencies, mode } = options;

    const claimed: { value?: Claim } = {};

    app.runInTransaction((tx) => {
        const settings = tx.findFirstRecordByData(
            "sync_settings",
            "key",
            "global"
        );

        if (
            !settings.getBool(
                mode === "names" ? "namesBackfillEnabled" : "enabled"
            )
        ) {
            return;
        }

        const state = tx.findFirstRecordByData("sync_state", "key", "global");
        const now = dependencies.now();

        if (
            ["leaseUntil", "nextRequestAt", "cooldownUntil"].some(
                (field) => Date.parse(state.getString(field)) > now
            )
        ) {
            return;
        }

        const rows = tx.findRecordsByFilter(
            "artists",
            mode === "names"
                ? "displayName = '' && (metadataNextAttemptAt = '' || metadataNextAttemptAt <= {:now})"
                : "syncEnabled = true && (nextAttemptAt = '' || nextAttemptAt <= {:now})",
            mode === "names"
                ? "metadataNextAttemptAt,id"
                : "-prioritized,nextAttemptAt,id",
            1,
            0,
            { now: syncDates.format(now) }
        );
        const [artist] = rows;

        if (artist == null) {
            return;
        }

        const timeoutSeconds = settings.getInt("requestTimeoutSeconds");
        const intervalMs = settings.getInt("requestIntervalSeconds") * 1000;
        const token = dependencies.token();

        state.set("attemptToken", token);
        state.set(
            "leaseUntil",
            syncDates.format(now + timeoutSeconds * 1000 + LEASE_GRACE_MS)
        );
        state.set("nextRequestAt", syncDates.format(now + intervalMs));
        artist.set(
            mode === "names" ? "metadataNextAttemptAt" : "nextAttemptAt",
            syncDates.format(now + DAY_MS)
        );

        if (mode === "snapshots") {
            artist.set("lastAttemptAt", syncDates.format(now));
            artist.set("attemptToken", token);
            artist.set("leaseUntil", state.getString("leaseUntil"));
        }

        tx.save(state);
        tx.save(artist);
        claimed.value = {
            artistId: artist.id,
            displayName: artist.getString("displayName"),
            intervalMs,
            metadataUpdatedAt: artist.getString("metadataUpdatedAt"),
            spotifyId: artist.getString("spotifyId"),
            timeoutSeconds,
            token,
        };
    });

    const claim = claimed.value;

    if (claim == null) {
        return { mode, status: "idle" };
    }

    let page: PageResult;

    try {
        page = dependencies.readPage(claim.spotifyId, claim.timeoutSeconds);
    } catch {
        page = { displayName: null, retryAfterMs: null, status: 0 };
    }

    let status = "stale";

    app.runInTransaction((tx) => {
        const state = tx.findFirstRecordByData("sync_state", "key", "global");
        const now = dependencies.now();

        if (
            state.getString("attemptToken") !== claim.token ||
            !(Date.parse(state.getString("leaseUntil")) > now)
        ) {
            if (page.status === 403 || page.status === 429) {
                applyCooldown(state, now, page);
                tx.save(state);
            }

            return;
        }

        const settings = tx.findFirstRecordByData(
            "sync_settings",
            "key",
            "global"
        );
        const rows = tx.findRecordsByFilter("artists", "id = {:id}", "", 1, 0, {
            id: claim.artistId,
        });
        const [artist] = rows;

        status = "skipped";

        const ownsArtist =
            artist != null && artist.getString("attemptToken") === claim.token;

        if (
            page.status === 200 &&
            page.displayName != null &&
            (mode === "names" || page.metrics != null)
        ) {
            const eligible =
                artist != null &&
                artist.getString("spotifyId") === claim.spotifyId &&
                settings.getBool(
                    mode === "names" ? "namesBackfillEnabled" : "enabled"
                ) &&
                (mode === "names"
                    ? artist.getString("displayName") === ""
                    : artist.getBool("syncEnabled") && ownsArtist);

            if (eligible && artist != null) {
                const canRefreshName =
                    artist.getString("displayName") === "" ||
                    (mode === "snapshots" &&
                        artist.getString("metadataSource") ===
                            "spotify-public-page" &&
                        artist.getString("displayName") === claim.displayName &&
                        artist.getString("metadataUpdatedAt") ===
                            claim.metadataUpdatedAt);

                if (canRefreshName) {
                    artist.set("displayName", page.displayName);
                    artist.set("metadataSource", "spotify-public-page");
                    artist.set("metadataUpdatedAt", syncDates.format(now));
                    artist.set("metadataNextAttemptAt", "");
                }

                if (mode === "snapshots" && page.metrics != null) {
                    const capture = saveSnapshot(tx, artist, page, now);

                    artist.set(
                        "lastSuccessAt",
                        syncDates.format(
                            Math.max(
                                capture,
                                timestampOrZero(
                                    artist.getString("lastSuccessAt")
                                )
                            )
                        )
                    );
                    artist.set(
                        "nextAttemptAt",
                        syncDates.format(syncDates.monday(capture) + 7 * DAY_MS)
                    );
                    // Only the first sync after a request goes ahead of other artists.
                    artist.set("prioritized", false);
                }

                tx.save(artist);
                status = mode === "names" ? "resolved" : "collected";
            }
        } else {
            applyCooldown(state, now, page);
            status = "failed";
        }

        if (mode === "snapshots" && artist != null && ownsArtist) {
            artist.set("attemptToken", "");
            artist.set("leaseUntil", "");
            tx.save(artist);
        }

        state.set(
            "nextRequestAt",
            syncDates.format(
                Math.max(
                    now +
                        Math.max(
                            claim.intervalMs,
                            settings.getInt("requestIntervalSeconds") * 1000
                        ),
                    timestampOrZero(state.getString("nextRequestAt"))
                )
            )
        );
        state.set("attemptToken", "");
        state.set("leaseUntil", "");
        tx.save(state);
    });

    return { artistId: claim.artistId, httpStatus: page.status, mode, status };
};

const applyCooldown = (state: DataRecord, now: number, page: PageResult) => {
    const minimum =
        page.status === 429 || page.status === 403
            ? THROTTLE_COOLDOWN_MS
            : ERROR_COOLDOWN_MS;
    const cooldown = Math.max(
        now + minimum,
        now + (page.retryAfterMs ?? 0),
        timestampOrZero(state.getString("cooldownUntil"))
    );

    state.set("cooldownUntil", syncDates.format(cooldown));
};

const timestampOrZero = (value: string) => {
    const timestamp = Date.parse(value);

    return Number.isNaN(timestamp) ? 0 : timestamp;
};

// PocketBase handlers load this module as a namespace.
// eslint-disable-next-line collation/export-matches-filename
export { collect, coverage, scheduled, scheduledBatch, stampOwnerName, tick };
export type { Claim, DataRecord, PageResult, SyncApp, SyncDependencies };
