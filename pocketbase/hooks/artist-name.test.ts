import { describe, expect, it } from "vitest";
import { TestRecord } from "../test/test-record.js";
import { stampOwnerName } from "./artist-name.js";

const NOW = Date.UTC(2026, 11, 27);

const STORED = {
    displayName: "Alex G",
    metadataSource: "spotify-public-page",
    metadataUpdatedAt: "2026-12-20 00:00:00.000Z",
};

const update = (changes: Record<string, unknown>) => {
    const record = new TestRecord("artists", STORED);

    Object.assign(record.values, changes);
    stampOwnerName(record, NOW);

    return record.values;
};

describe("stampOwnerName", () => {
    it("marks a name changed in the dashboard as the owner's", () => {
        expect(update({ displayName: "(Sandy) Alex G" })).toEqual({
            displayName: "(Sandy) Alex G",
            metadataSource: "owner",
            metadataUpdatedAt: "2026-12-27T00:00:00.000Z",
        });
    });

    it("keeps the source of a name saved by the sync job", () => {
        const changes = {
            displayName: "(Sandy) Alex G",
            metadataSource: "spotify-public-page",
            metadataUpdatedAt: "2026-12-26 00:00:00.000Z",
        };

        expect(update(changes)).toEqual(changes);
    });

    it("ignores updates that keep the name", () => {
        expect(update({ syncEnabled: true })).toEqual({
            ...STORED,
            syncEnabled: true,
        });
    });
});
