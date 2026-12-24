import { chunk, sampleSize } from "lodash";
import { parseArgs } from "node:util";
import { loadPocketBaseConfig } from "../config";
import { PocketBaseClient } from "../storage/pocketbase";

type Candidate = {
    id: string;
    spotifyId: string;
};

const MAX_COUNT = 10000;

// PocketBase's largest page.
const PAGE_SIZE = 1000;

// Matches the batch.maxRequests setting from the collections migration.
const BATCH_SIZE = 100;

// Skip unnamed artists whose name lookup already failed once, since a failed
// page read puts the whole sync job into a cooldown.
const ELIGIBLE =
    "syncEnabled = false && (displayName != '' || metadataNextAttemptAt = '')";

const FIELDS = "id,spotifyId";

const sample = async (client: PocketBaseClient, count: number) => {
    const { totalItems } = await client.run((pb) =>
        pb
            .collection("artists")
            .getList(1, 1, { fields: FIELDS, filter: ELIGIBLE })
    );

    // Random pages overlap too much when taking most of the eligible artists.
    if (totalItems <= count * 2) {
        const all = await client.run((pb) =>
            pb.collection("artists").getFullList<Candidate>({
                batch: PAGE_SIZE,
                fields: FIELDS,
                filter: ELIGIBLE,
            })
        );

        return { artists: sampleSize(all, count), totalItems };
    }

    const sampled = new Map<string, Candidate>();

    while (sampled.size < count) {
        // Always page 1: the order is reshuffled on every request.
        const { items } = await client.run((pb) =>
            pb.collection("artists").getList<Candidate>(1, PAGE_SIZE, {
                fields: FIELDS,
                filter: ELIGIBLE,
                skipTotal: true,
                sort: "@random",
            })
        );

        for (const artist of items) {
            if (sampled.size < count) {
                sampled.set(artist.id, artist);
            }
        }
    }

    return { artists: [...sampled.values()], totalItems };
};

const enable = async (client: PocketBaseClient, artists: Candidate[]) => {
    let enabled = 0;

    for (const group of chunk(artists, BATCH_SIZE)) {
        await client.run((pb) => {
            const batch = pb.createBatch();

            for (const artist of group) {
                batch
                    .collection("artists")
                    .update(artist.id, { syncEnabled: true });
            }

            return batch.send();
        });

        enabled += group.length;
        process.stderr.write(`Enabled ${enabled}/${artists.length}\n`);

        for (const artist of group) {
            process.stdout.write(artist.spotifyId + "\n");
        }
    }
};

const main = async () => {
    const { values } = parseArgs({
        options: {
            count: { default: "1000", type: "string" },
            enable: { default: false, type: "boolean" },
        },
    });
    const count = Number(values.count);

    if (!Number.isInteger(count) || count < 1 || count > MAX_COUNT) {
        throw new Error(`Provide --count between 1 and ${MAX_COUNT}.`);
    }

    const client = new PocketBaseClient(loadPocketBaseConfig());
    const { artists, totalItems } = await sample(client, count);

    process.stderr.write(
        `Sampled ${artists.length} of ${totalItems} eligible artists from ${client.origin}\n`
    );

    if (!values.enable) {
        for (const artist of artists) {
            process.stdout.write(artist.spotifyId + "\n");
        }

        process.stderr.write("Dry run: pass --enable to turn on syncing.\n");

        return;
    }

    // When enabling, stdout lists only the IDs that were actually enabled.
    await enable(client, artists);
};

void main().catch((error: unknown) => {
    process.stderr.write(
        (error instanceof Error ? error.message : "Enabling sync failed.") +
            "\n"
    );
    process.exitCode = 1;
});
