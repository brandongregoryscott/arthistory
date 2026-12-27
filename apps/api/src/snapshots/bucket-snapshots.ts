import type { ArtistSnapshot, SnapshotResolution } from "@repo/common";
import { DateUtils } from "@repo/common";
import { sortBy } from "lodash-es";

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

    return sortBy([...selected.values()], ["timestamp", "id"]);
};

const snapshotBucket = (timestamp: string, resolution: SnapshotResolution) => {
    if (resolution === "weekly") {
        return new Date(
            DateUtils.getWeekStart(Date.parse(timestamp))
        ).toISOString();
    }

    const date = new Date(timestamp);

    date.setUTCHours(0, 0, 0, 0);

    if (resolution !== "daily") {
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
