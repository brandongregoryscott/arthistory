import type { Server } from "node:http";
import { createApp } from "./app";
import { config } from "./config";
import { logger } from "./logging/logger";

const SHUTDOWN_TIMEOUT_MS = 10_000;

const main = async () => {
    const { metrics, nest } = await createApp();
    let metricsServer: Server | undefined;

    const stop = async (signal: NodeJS.Signals) => {
        logger.info({ event: "stopping", signal }, "API stopping");
        setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();
        metricsServer?.close();
        await nest.close();
        logger.info({ event: "stopped" }, "API stopped");
        process.exit(0);
    };

    await nest.listen(config.PORT);
    logger.info({ event: "listening", port: config.PORT }, "API listening");

    for (const signal of ["SIGTERM", "SIGINT"] as const) {
        process.once(signal, () => void stop(signal).catch(handleFailure));
    }

    metricsServer = metrics.app.listen(
        config.METRICS_PORT,
        config.METRICS_HOST
    );
    metricsServer.once("error", handleFailure);
};

const handleFailure = (error: unknown) => {
    logger.error(
        { err: error, event: "startup-failed" },
        "API or metrics listener failed"
    );
    process.exit(1);
};

void main().catch(handleFailure);
