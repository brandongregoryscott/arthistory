import type { RunOptions, SyncDependencies } from "./run-sync.js";
import type { DataRecord, SyncApp } from "./sync-app.js";
import { runSync } from "./run-sync.js";
import { syncDates } from "./sync-dates.js";

type BatchOptions = {
    app: SyncApp;
    dependencies: SyncDependencies;
    /** Called as each artist finishes, since a large batch can run for a long time. */
    onResult(result: ReturnType<typeof runSync>, attempt: number): void;
    wait(milliseconds: number): void;
};

const tick = (app: SyncApp, dependencies: SyncDependencies) =>
    runSync({ app, dependencies, mode: "names" });

const collect = (app: SyncApp, dependencies: SyncDependencies) =>
    runSync({ app, dependencies, mode: "snapshots" });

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

const scheduledBatch = (options: BatchOptions) => {
    const { app, dependencies, onResult, wait } = options;
    const settings = app.findFirstRecordByData(
        "sync_settings",
        "key",
        "global"
    );
    const maxArtists = Math.max(1, settings.getInt("maxArtistsPerTick"));
    const intervalMs = settings.getInt("requestIntervalSeconds") * 1000;
    let preferredMode: RunOptions["mode"] | undefined;

    for (let attempt = 0; attempt < maxArtists; attempt += 1) {
        const result = scheduled(app, dependencies, preferredMode);

        if (result.status === "idle") {
            break;
        }

        onResult(result, attempt + 1);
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

// Pocketbase handlers load this module as a namespace.
// eslint-disable-next-line collation/export-matches-filename
export { collect, coverage, scheduled, scheduledBatch, stampOwnerName, tick };
