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
    const { app, metrics } = await import("../src/app.js");
    const { artistCache } = await import("../src/artists/artist-service.js");

    await artistCache.start((error) => {
        throw error;
    });

    const server = await listen(app);
    const metricsServer = await listen(metrics.app);

    return {
        app,
        metricsOrigin: getOrigin(metricsServer),
        origin: getOrigin(server),
        registry: metrics.registry,
        stop: async () => {
            artistCache.stop();
            await Promise.all([close(server), close(metricsServer)]);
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
