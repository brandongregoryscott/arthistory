import { getArtistPalette } from "@repo/common";
import { describe, expect, it } from "vitest";
import { renderShareCard } from "./share-card";

describe("renderShareCard", () => {
    it("renders a 1200×630 PNG", async () => {
        const png = await renderShareCard({
            curve: [
                { x: 0, y: 0.2 },
                { x: 0.5, y: 0.6 },
                { x: 1, y: 1 },
            ],
            headline: "207× since January 2020",
            name: "Mon Leiden",
            palette: getArtistPalette("4Z8W4fKeB5YxbusRsdQVPb"),
        });
        const view = Buffer.from(png);

        expect(view.subarray(1, 4).toString("ascii")).toBe("PNG");
        expect(view.readUInt32BE(16)).toBe(1200);
        expect(view.readUInt32BE(20)).toBe(630);
    });
});
