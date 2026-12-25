type DataRecord = {
    getBool(field: string): boolean;
    getInt(field: string): number;
    getString(field: string): string;
    id: string;
    original(): DataRecord;
    set(field: string, value: unknown): void;
};

type SyncApp = {
    countRecords(collection: string, filter?: unknown): number;
    delete(record: DataRecord): void;
    findCollectionByNameOrId(collection: string): unknown;
    findFirstRecordByData(
        collection: string,
        field: string,
        value: string
    ): DataRecord;
    findRecordById(collection: string, id: string): DataRecord;
    findRecordsByFilter(
        collection: string,
        filter: string,
        sort: string,
        limit: number,
        offset: number,
        params?: Record<string, unknown>
    ): DataRecord[];
    runInTransaction(operation: (app: SyncApp) => void): void;
    save(record: DataRecord): void;
};

export type { DataRecord, SyncApp };
