import type { Artist, ArtistSnapshot } from "@repo/common";
import { WEEK_MS } from "@repo/common";

class TestArtist {
    static readonly ID = "5AyEXCtu3xnnsTGCo4RVZh";

    static create(changes: Partial<Artist> = {}): Artist {
        return {
            id: TestArtist.ID,
            isTracked: true,
            name: "Duster",
            slug: "duster",
            syncEnabled: true,
            ...changes,
        };
    }

    /** Weekly readings that grow by 100 followers, ending at `latest`. */
    static createSnapshots(latest = Date.now()): ArtistSnapshot[] {
        return Array.from({ length: 12 }, (_item, week) => ({
            followers: 1000 + week * 100,
            id: TestArtist.ID,
            monthlyListeners: null,
            popularity: null,
            timestamp: new Date(latest - (11 - week) * WEEK_MS).toISOString(),
        }));
    }
}

export { TestArtist };
