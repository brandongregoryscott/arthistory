import type { PageResult } from "./read-artist-name.js";
import type { DataRecord, SyncApp } from "./sync-app.js";
import { saveSnapshot } from "./save-snapshot.js";
import { syncDates } from "./sync-dates.js";

type RunOptions = {
    app: SyncApp;
    dependencies: SyncDependencies;
    mode: "names" | "snapshots";
};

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

type FinishOptions = {
    claim: Claim;
    page: PageResult;
} & RunOptions;

type SavePageOptions = {
    artist: DataRecord;
    now: number;
} & Omit<FinishOptions, "dependencies">;

const DAY_MS = 24 * 60 * 60 * 1000;

const ERROR_COOLDOWN_MS = 5 * 60 * 1000;

const THROTTLE_COOLDOWN_MS = 60 * 60 * 1000;

const LEASE_GRACE_MS = 30000;

/**
 * Updates the artist who has waited longest. Their page is read between two transactions, so a slow
 * response never holds up the database. The lease keeps other runs away in the meantime.
 */
const runSync = (options: RunOptions) => {
    const { dependencies, mode } = options;
    const claim = claimArtist(options);

    if (claim === undefined) {
        return { mode, status: "idle" };
    }

    let page: PageResult;
    let error: string | undefined;

    try {
        page = dependencies.readPage(claim.spotifyId, claim.timeoutSeconds);
    } catch (caught) {
        error = String(caught);
        page = { displayName: null, retryAfterMs: null, status: 0 };
    }

    const status = finishRun({ ...options, claim, page });

    return {
        artistId: claim.artistId,
        error,
        httpStatus: page.status,
        mode,
        status,
    };
};

/** Undefined when syncing is off, another run has the lease, or nobody is due. */
const claimArtist = (options: RunOptions): Claim | undefined => {
    const { app, dependencies, mode } = options;
    const claimed: { value?: Claim } = {};

    app.runInTransaction((tx) => {
        const settings = tx.findFirstRecordByData(
            "sync_settings",
            "key",
            "global"
        );

        if (!settings.getBool(getEnabledField(mode))) {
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

    return claimed.value;
};

/** Stores what was read and gives up the lease. Returns how the run went. */
const finishRun = (options: FinishOptions): string => {
    const { app, claim, dependencies, mode, page } = options;
    let status = "stale";

    app.runInTransaction((tx) => {
        const state = tx.findFirstRecordByData("sync_state", "key", "global");
        const now = dependencies.now();

        // Another run took over after the lease ended.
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
        const [artist] = tx.findRecordsByFilter(
            "artists",
            "id = {:id}",
            "",
            1,
            0,
            { id: claim.artistId }
        );

        if (!isUsable(page, mode)) {
            applyCooldown(state, now, page);
            status = "failed";
        } else if (
            artist != null &&
            settings.getBool(getEnabledField(mode)) &&
            isStillDue(artist, claim, mode)
        ) {
            savePage({ app: tx, artist, claim, mode, now, page });
            status = mode === "names" ? "resolved" : "collected";
        } else {
            status = "skipped";
        }

        if (
            mode === "snapshots" &&
            artist != null &&
            artist.getString("attemptToken") === claim.token
        ) {
            artist.set("attemptToken", "");
            artist.set("leaseUntil", "");
            tx.save(artist);
        }

        const intervalMs = Math.max(
            claim.intervalMs,
            settings.getInt("requestIntervalSeconds") * 1000
        );

        state.set(
            "nextRequestAt",
            syncDates.format(
                Math.max(
                    now + intervalMs,
                    timestampOrZero(state.getString("nextRequestAt"))
                )
            )
        );
        state.set("attemptToken", "");
        state.set("leaseUntil", "");
        tx.save(state);
    });

    return status;
};

const savePage = (options: SavePageOptions) => {
    const { app, artist, claim, mode, now, page } = options;

    if (canRefreshName(artist, claim, mode)) {
        artist.set("displayName", page.displayName);
        artist.set("metadataSource", "spotify-public-page");
        artist.set("metadataUpdatedAt", syncDates.format(now));
        artist.set("metadataNextAttemptAt", "");
    }

    if (mode === "snapshots") {
        const capture = saveSnapshot(app, artist, page, now);

        artist.set(
            "lastSuccessAt",
            syncDates.format(
                Math.max(
                    capture,
                    timestampOrZero(artist.getString("lastSuccessAt"))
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

    app.save(artist);
};

const getEnabledField = (mode: RunOptions["mode"]) =>
    mode === "names" ? "namesBackfillEnabled" : "enabled";

const isUsable = (page: PageResult, mode: RunOptions["mode"]) =>
    page.status === 200 &&
    page.displayName != null &&
    (mode === "names" || page.metrics != null);

/** The owner can change an artist while their page is being read. */
const isStillDue = (
    artist: DataRecord,
    claim: Claim,
    mode: RunOptions["mode"]
) =>
    artist.getString("spotifyId") === claim.spotifyId &&
    (mode === "names"
        ? artist.getString("displayName") === ""
        : artist.getBool("syncEnabled") &&
          artist.getString("attemptToken") === claim.token);

/** Names set by the owner are kept, even if that happened while the page was being read. */
const canRefreshName = (
    artist: DataRecord,
    claim: Claim,
    mode: RunOptions["mode"]
) =>
    artist.getString("displayName") === "" ||
    (mode === "snapshots" &&
        artist.getString("metadataSource") === "spotify-public-page" &&
        artist.getString("displayName") === claim.displayName &&
        artist.getString("metadataUpdatedAt") === claim.metadataUpdatedAt);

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

export { runSync };
export type { RunOptions, SyncDependencies };
