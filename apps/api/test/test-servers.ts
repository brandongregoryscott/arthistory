import type { Express } from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

/** Runs Express apps on free ports until they're all closed. */
class TestServers {
    readonly #servers: Server[] = [];

    static getOrigin(server: Server): string {
        return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    }

    async close() {
        await Promise.all(
            this.#servers.splice(0).map(
                (server) =>
                    new Promise<void>((resolve, reject) => {
                        server.close((error) =>
                            error == null ? resolve() : reject(error)
                        );

                        server.closeAllConnections();
                    })
            )
        );
    }

    /** Returns the app's origin. */
    async listen(app: Express): Promise<string> {
        const server = app.listen(0, "127.0.0.1");

        this.#servers.push(server);
        await new Promise<void>((resolve, reject) => {
            server.once("listening", resolve);
            server.once("error", reject);
        });

        return TestServers.getOrigin(server);
    }
}

export { TestServers };
