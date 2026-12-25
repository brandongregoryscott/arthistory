import { Module } from "@nestjs/common";
import { loadPocketbaseConfig } from "../config";
import { PocketbaseClient } from "./pocketbase-client";

@Module({
    exports: [PocketbaseClient],
    providers: [
        {
            provide: PocketbaseClient,
            useFactory: () => new PocketbaseClient(loadPocketbaseConfig()),
        },
    ],
})
class StorageModule {}

export { StorageModule };
