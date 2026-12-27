type DataRecord = {
    getString(field: string): string;
    original(): DataRecord;
    set(field: string, value: unknown): void;
};

/** The parts of Pocketbase's app that the hooks use. */
type RecordApp = {
    findRecordsByFilter(
        collection: string,
        filter: string,
        sort: string,
        limit: number,
        offset: number,
        params?: Record<string, unknown>
    ): DataRecord[];
};

export type { DataRecord, RecordApp };
