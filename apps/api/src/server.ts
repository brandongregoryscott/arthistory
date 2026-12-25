import { app, metrics } from "./app";
import { artistCache } from "./artists/artist-service";
import { config } from "./config";
import { logger } from "./logger";
import { storyJob } from "./stories";

const main = async () => {
    await artistCache.start((error) => {
        logger.error(
            { err: error, event: "artist-cache.refresh-failed" },
            "Artist cache refresh failed"
        );
    });
    logger.info(
        { ...artistCache.coverage, event: "artist-cache.ready" },
        "Artist cache ready"
    );

    storyJob.start({
        onError: (error) => {
            logger.error(
                { err: error, event: "stories.failed" },
                "Artist stories failed"
            );
        },
        onFinish: (result) => {
            if (result.saved > 0) {
                logger.info(
                    { ...result, event: "stories.saved" },
                    "Artist stories saved"
                );
            }
        },
    });

    const server = app.listen(config.PORT, () => {
        logger.info({ event: "listening", port: config.PORT }, "API listening");
    });

    const metricsServer = metrics.app.listen(
        config.METRICS_PORT,
        config.METRICS_HOST
    );

    for (const listener of [server, metricsServer]) {
        listener.on("error", (error: Error) => {
            logger.error(
                { err: error, event: "startup-failed" },
                "API or metrics listener failed"
            );
            process.exit(1);
        });
    }

    for (const signal of ["SIGTERM", "SIGINT"] as const) {
        process.once(signal, () => {
            logger.info({ event: "stopping", signal }, "API stopping");
            artistCache.stop();
            storyJob.stop();

            let remaining = 2;

            for (const listener of [server, metricsServer]) {
                listener.close(() => {
                    remaining -= 1;

                    if (remaining !== 0) {
                        return;
                    }

                    logger.info({ event: "stopped" }, "API stopped");
                    process.exit(0);
                });
            }

            setTimeout(() => process.exit(1), 10_000).unref();
        });
    }
};

void main().catch((error: unknown) => {
    artistCache.stop();
    storyJob.stop();
    logger.error(
        { err: error, event: "startup-failed" },
        "API initialization failed"
    );
    process.exit(1);
});
