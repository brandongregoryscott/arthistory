import type { Registry } from "@prometheus-io/client";
import type { Express } from "express";
import { TestServers } from "./test-servers";

type TestApi = {
    app: Express;
    metricsOrigin: string;
    origin: string;
    registry: Registry;
    stop: () => Promise<void>;
};

/** Starts the real app on free ports. Set its environment first, since it's read on import. */
const startTestApi = async (): Promise<TestApi> => {
    const { createApp } = await import("../src/app.js");
    const { app, metrics, nest } = await createApp();

    await nest.listen(0, "127.0.0.1");

    const servers = new TestServers();

    return {
        app,
        metricsOrigin: await servers.listen(metrics.app),
        origin: TestServers.getOrigin(nest.getHttpServer()),
        registry: metrics.registry,
        stop: async () => {
            nest.getHttpServer().closeAllConnections();
            await Promise.all([nest.close(), servers.close()]);
        },
    };
};

export { startTestApi };
export type { TestApi };
