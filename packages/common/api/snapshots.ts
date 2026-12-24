import type { SnapshotResolution } from "./snapshot-resolution.js";
import type { ArtistSnapshot } from "./types/index.js";

const bucketSnapshots = (
    snapshots: ArtistSnapshot[],
    resolution: SnapshotResolution
) => {
    const selected = new Map<string, ArtistSnapshot>();

    for (const snapshot of snapshots) {
        const timestamp = snapshotBucket(snapshot.timestamp, resolution);
        const key = `${snapshot.id}:${timestamp}`;
        const previous = selected.get(key);

        if (
            previous == null ||
            Date.parse(snapshot.capturedAt ?? snapshot.timestamp) >=
                Date.parse(previous.capturedAt ?? previous.timestamp)
        ) {
            selected.set(key, { ...snapshot, timestamp });
        }
    }

    return [...selected.values()].sort((a, b) => {
        const timestamp = a.timestamp.localeCompare(b.timestamp);

        return timestamp !== 0 ? timestamp : a.id.localeCompare(b.id);
    });
};

const snapshotBucket = (timestamp: string, resolution: SnapshotResolution) => {
    const date = new Date(timestamp);

    date.setUTCHours(0, 0, 0, 0);

    if (resolution === "weekly") {
        date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    } else if (resolution !== "daily") {
        date.setUTCDate(1);

        if (resolution === "quarterly") {
            date.setUTCMonth(Math.floor(date.getUTCMonth() / 3) * 3);
        } else if (resolution === "yearly") {
            date.setUTCMonth(0);
        }
    }

    return date.toISOString();
};

export { bucketSnapshots, snapshotBucket };
