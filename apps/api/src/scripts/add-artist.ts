import { parseArgs } from "node:util";
import { ArtistRegistry } from "../artists/artist-registry";
import { loadPocketbaseConfig } from "../config";
import { PocketbaseClient } from "../storage/pocketbase-client";

const main = async () => {
    const { values } = parseArgs({ options: { artist: { type: "string" } } });

    if (values.artist == null) {
        throw new Error("Provide --artist with a Spotify ID or URL.");
    }

    const result = await new ArtistRegistry({
        client: new PocketbaseClient(loadPocketbaseConfig()),
    }).add(values.artist);

    process.stdout.write(JSON.stringify(result, null, 4) + "\n");
};

void main().catch((error: unknown) => {
    process.stderr.write(
        (error instanceof Error
            ? error.message
            : "Artist registration failed.") + "\n"
    );
    process.exitCode = 1;
});
