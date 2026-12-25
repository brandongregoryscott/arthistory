import type { DataRecord } from "../hooks/sync-app.js";

/** An in-memory record. Lives outside `hooks/` so the build doesn't deploy it. */
class TestRecord implements DataRecord {
    id = "";

    values: Record<string, unknown> = {};

    constructor(readonly collection: unknown) {}

    getBool(field: string) {
        return this.values[field] === true;
    }

    getInt(field: string) {
        return Number(this.values[field] ?? 0);
    }

    getString(field: string) {
        return String(this.values[field] ?? "");
    }

    original() {
        return this;
    }

    set(field: string, value: unknown) {
        this.values[field] = value;
    }
}

export { TestRecord };
