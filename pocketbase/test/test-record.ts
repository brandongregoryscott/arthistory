import type { DataRecord } from "../hooks/record-app.js";

/** An in-memory record. Lives outside `hooks/` so the build doesn't deploy it. */
class TestRecord implements DataRecord {
    readonly stored: Record<string, unknown>;

    values: Record<string, unknown>;

    constructor(
        readonly collection: string,
        stored: Record<string, unknown> = {}
    ) {
        this.stored = stored;
        this.values = { ...stored };
    }

    getString(field: string) {
        return String(this.values[field] ?? "");
    }

    original() {
        return new TestRecord(this.collection, this.stored);
    }

    set(field: string, value: unknown) {
        this.values[field] = value;
    }
}

export { TestRecord };
