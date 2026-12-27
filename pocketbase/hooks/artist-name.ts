import type { DataRecord } from "./record-app.js";

/** Marks names typed into the dashboard, so the sync job never replaces them. */
const stampOwnerName = (record: DataRecord, now: number) => {
    const original = record.original();

    const isChanged = (field: string) =>
        record.getString(field) !== original.getString(field);

    // The sync job dates the names it saves, and says where they came from.
    if (!isChanged("displayName") || isChanged("metadataUpdatedAt")) {
        return;
    }

    record.set("metadataSource", "owner");
    record.set("metadataUpdatedAt", new Date(now).toISOString());
};

// Pocketbase handlers load this module as a namespace.
// eslint-disable-next-line collation/export-matches-filename
export { stampOwnerName };
