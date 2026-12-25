import type * as ArtistSync from "./artist-sync.js";
import type * as ReadArtistName from "./read-artist-name.js";
import type { SyncApp } from "./sync-app.js";

cronAdd("artist-sync", "* * * * *", () => {
    const job = require(__hooks + "/artist-sync.js") as typeof ArtistSync;

    try {
        const results = job.scheduledBatch(
            $app as unknown as SyncApp,
            {
                now: () => Date.now(),
                readPage: (id, timeoutSeconds) =>
                    (
                        require(
                            __hooks + "/read-artist-name.js"
                        ) as typeof ReadArtistName
                    ).readArtistName({
                        execute: (args) =>
                            toString($os.cmd("curl", ...args).output()),
                        id,
                        now: () => Date.now(),
                        timeoutSeconds,
                    }),
                token: () => $security.randomString(32),
            },
            (milliseconds) => sleep(milliseconds)
        );

        for (const [index, result] of results.entries()) {
            // eslint-disable-next-line no-console -- We need these logs to hit stdout/stdderr to be picked up by the logging service
            console.log(
                JSON.stringify({
                    batchAttempt: index + 1,
                    coverage: job.coverage($app as unknown as SyncApp),
                    error: result.error,
                    httpStatus: result.httpStatus,
                    message: "Artist sync",
                    mode: result.mode,
                    status: result.status,
                })
            );

            $app.logger().info(
                "Artist sync",
                "status",
                result.status,
                "mode",
                result.mode,
                "artistId",
                result.artistId,
                "httpStatus",
                result.httpStatus,
                "error",
                result.error,
                "coverage",
                job.coverage($app as unknown as SyncApp)
            );
        }
    } catch {
        // eslint-disable-next-line no-console -- We need these logs to hit stdout/stdderr to be picked up by the logging service
        console.error(
            JSON.stringify({
                message: "Artist sync",
                mode: "unknown",
                status: "failed",
            })
        );

        $app.logger().error(
            "Artist sync failed; persisted reservation retained for recovery"
        );
    }
});

onRecordUpdateRequest((event) => {
    (require(__hooks + "/artist-sync.js") as typeof ArtistSync).stampOwnerName(
        event.record as core.Record,
        Date.now()
    );

    return event.next();
}, "artists");

onBootstrap((event) => {
    event.next();

    if (!$os.args.includes("serve")) {
        return;
    }

    const settings = $app.findFirstRecordByData(
        "sync_settings",
        "key",
        "global"
    );
    const due = $app.findRecordsByFilter(
        "artists",
        "syncEnabled = true && (nextAttemptAt = '' || nextAttemptAt <= {:now})",
        "nextAttemptAt,id",
        1,
        0,
        { now: new Date().toISOString().replace("T", " ") }
    );

    $app.logger().info(
        "Artist jobs ready",
        "collectionEnabled",
        settings.getBool("enabled"),
        "dueSnapshots",
        due.length > 0
    );
});
