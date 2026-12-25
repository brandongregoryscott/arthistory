import type { Registry } from "@prometheus-io/client";
import type { Express } from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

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

    const metricsServer = await listen(metrics.app);

    return {
        app,
        metricsOrigin: getOrigin(metricsServer),
        origin: getOrigin(nest.getHttpServer()),
        registry: metrics.registry,
        stop: async () => {
            nest.getHttpServer().closeAllConnections();
            await Promise.all([nest.close(), close(metricsServer)]);
        },
    };
};

const listen = async (app: Express) =>
    new Promise<Server>((resolve) => {
        const server = app.listen(0, "127.0.0.1", () => resolve(server));
    });

const close = async (server: Server) => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
};

const getOrigin = (server: Server) =>
    `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

export { startTestApi };
export type { TestApi };
