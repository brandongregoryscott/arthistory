import type { Artist } from "@repo/common";
import type { FuseSortFunctionArg } from "fuse.js";
import { SpotifyUtils, ValidationError } from "@repo/common";
import Fuse from "fuse.js";
import { isArray, isBoolean, isString, uniq, isEmpty } from "lodash-es";
import type { ArtistRecord } from "./artist-record";
import { isPocketbaseRecordId } from "../utilities/is-pocketbase-record-id";
import { toArtist } from "./artist-record";

type IndexLimits = {
    maxArtists?: number;
    maxNames?: number;
    maxTextBytes?: number;
};

type IndexedArtist = {
    artist: ArtistRecord;
    hasHistory: boolean;
    names: string[];
};

const MAX_QUERY_LENGTH = 100;

const MAX_RESULTS = 20;

const MAX_INDEX_ARTISTS = 250000;

const DEFAULT_MAX_NAMES = 1000000;

const DEFAULT_MAX_TEXT_BYTES = 64 * 1024 * 1024;

class ArtistSearchIndex {
    readonly #artists = new Map<string, IndexedArtist>();

    readonly #limits: Required<IndexLimits>;

    readonly #recordIds = new Map<string, IndexedArtist>();

    readonly #slugs = new Map<string, IndexedArtist>();

    #fuse: Fuse<IndexedArtist> | undefined;

    #nameCount = 0;

    /** Kept up to date as artists are added, since every sync logs it. */
    #namedCount = 0;

    #query = "";

    #textBytes = 0;

    constructor(limits: IndexLimits = {}) {
        this.#limits = {
            maxArtists: limits.maxArtists ?? MAX_INDEX_ARTISTS,
            maxNames: limits.maxNames ?? DEFAULT_MAX_NAMES,
            maxTextBytes: limits.maxTextBytes ?? DEFAULT_MAX_TEXT_BYTES,
        };

        if (
            Object.values(this.#limits).some(
                (value) => !Number.isSafeInteger(value) || value < 1
            )
        ) {
            throw new Error(
                "Artist search index limits must be positive integers."
            );
        }
    }

    get coverage() {
        return {
            artists: this.#artists.size,
            named: this.#namedCount,
            unresolved: this.#artists.size - this.#namedCount,
        };
    }

    add(record: ArtistRecord) {
        const aliases = record.aliases ?? [];

        if (
            !isPocketbaseRecordId(record.id) ||
            !SpotifyUtils.isId(record.spotifyId) ||
            !isString(record.displayName) ||
            record.displayName.length > 500 ||
            !isBoolean(record.syncEnabled) ||
            !isArray(aliases) ||
            aliases.length > 100 ||
            aliases.some((alias) => !isString(alias) || alias.length > 500) ||
            this.#artists.has(record.spotifyId) ||
            this.#recordIds.has(record.id)
        ) {
            throw new Error("Invalid or duplicate artist record.");
        }

        const names = uniq(
            [record.displayName, ...aliases]
                .map(normalizeArtistName)
                .filter((name) => !isEmpty(name))
        );
        const nameCount = this.#nameCount + names.length;
        const textBytes =
            this.#textBytes +
            Buffer.byteLength(JSON.stringify(record)) +
            Buffer.byteLength(names.join("\n"));

        if (
            this.#artists.size >= this.#limits.maxArtists ||
            nameCount > this.#limits.maxNames ||
            textBytes > this.#limits.maxTextBytes
        ) {
            throw new Error(
                "Artist search index exceeds its budget; rebuild aborted."
            );
        }

        this.#nameCount = nameCount;
        this.#textBytes = textBytes;

        const entry = {
            artist: { ...record, aliases: [...aliases] },
            hasHistory: false,
            names,
        };

        this.#artists.set(record.spotifyId, entry);
        this.#recordIds.set(record.id, entry);

        if (!isEmpty(record.displayName.trim())) {
            this.#namedCount += 1;
        }

        if (!isEmpty(record.slug)) {
            this.#slugs.set(record.slug, entry);
        }

        this.#fuse = undefined;
    }

    findBySlug(slug: string): Artist | undefined {
        const entry = this.#slugs.get(slug);

        return entry === undefined ? undefined : this.#toCurrentArtist(entry);
    }

    finish() {
        const namesByArtist = new Map<IndexedArtist, string[]>();

        // Searching a merged artist's old name finds who they're now part of.
        for (const entry of this.#artists.values()) {
            const current = this.#findCurrent(entry);
            const names = namesByArtist.get(current) ?? [];

            namesByArtist.set(current, [...names, ...entry.names]);
        }

        const searchable = [...namesByArtist].map(([entry, names]) => ({
            ...entry,
            names: uniq(names),
        }));

        // sortBy compares code points, which would misplace accented and lowercase names.
        // eslint-disable-next-line collation/prefer-lodash
        const entries = searchable.sort((left, right) => {
            const name = left.artist.displayName.localeCompare(
                right.artist.displayName
            );

            return name !== 0
                ? name
                : left.artist.spotifyId.localeCompare(right.artist.spotifyId);
        });

        this.#fuse = new Fuse(entries, {
            ignoreLocation: true,
            keys: ["names"],
            sortFn: (left, right) => {
                const leftRank = matchRank(left, this.#query);
                const rightRank = matchRank(right, this.#query);

                if (leftRank !== rightRank) {
                    return leftRank - rightRank;
                }

                if (leftRank === 3 && left.score !== right.score) {
                    return left.score - right.score;
                }

                return left.idx - right.idx;
            },
            threshold: 0.34,
        });
    }

    /** Keyed by the IDs asked for. A merged artist's ID has the artist they're now part of. */
    list(ids: string[]): Record<string, Artist> {
        const result: Record<string, Artist> = {};

        for (const id of ids) {
            const entry = this.#artists.get(id);

            if (entry != null) {
                result[id] = this.#toCurrentArtist(entry);
            }
        }

        return result;
    }

    markHistory(recordId: string) {
        const entry = this.#recordIds.get(recordId);

        if (entry != null) {
            entry.hasHistory = true;
        }
    }

    /** Adds an artist, or updates whether a listed one is syncing, without a rebuild. */
    save(record: ArtistRecord) {
        const existing = this.#artists.get(record.spotifyId);

        if (existing != null) {
            existing.artist.syncEnabled = record.syncEnabled;

            return;
        }

        const fuse = this.#fuse;

        this.add(record);

        const added = this.#artists.get(record.spotifyId);

        // Before finish() there's no search index to extend yet.
        if (fuse == null || added == null) {
            return;
        }

        fuse.add(added);
        this.#fuse = fuse;
    }

    search(input: string): Artist[] {
        const query = normalizeArtistName(parseSearchName(input));

        if (isEmpty(query)) {
            return [];
        }

        if (this.#fuse == null) {
            throw new Error("Artist search index is not ready.");
        }

        this.#query = query;

        return this.#fuse
            .search(query, { limit: MAX_RESULTS })
            .map((result) =>
                toArtist(result.item.artist, result.item.hasHistory)
            );
    }

    /** Who a merged artist is now part of, if that artist is stored. Everyone else is themselves. */
    #findCurrent(entry: IndexedArtist): IndexedArtist {
        const seen = new Set([entry]);
        let current = entry;

        while (true) {
            const next = this.#artists.get(current.artist.mergedIntoId);

            if (next === undefined) {
                return current;
            }

            // Out-of-date merges can point at each other.
            if (seen.has(next)) {
                return entry;
            }

            seen.add(next);
            current = next;
        }
    }

    #toCurrentArtist(entry: IndexedArtist): Artist {
        const { artist, hasHistory } = this.#findCurrent(entry);

        return toArtist(artist, hasHistory);
    }
}

const normalizeArtistName = (name: string) => {
    const folded = name
        .normalize("NFKD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .replace(/\s+/gu, " ")
        .trim();
    const letters = folded
        .replace(/[^\p{L}\p{N}\s]/gu, "")
        .replace(/\s+/gu, " ")
        .trim();

    // Symbol-only display names still need to be searchable.
    return isEmpty(letters) ? folded : letters;
};

const parseSearchName = (input: unknown): string => {
    if (!isString(input) || input.length > MAX_QUERY_LENGTH) {
        throw new ValidationError(
            `Search name must be a string of at most ${MAX_QUERY_LENGTH} characters.`
        );
    }

    return input;
};

const matchRank = (entry: FuseSortFunctionArg, query: string) => {
    const { matches = [] } = entry;
    let rank = 3;

    for (const { value } of matches) {
        if (value === query) {
            return 0;
        }

        if (value.startsWith(query)) {
            rank = Math.min(rank, 1);
        } else if (value.includes(query)) {
            rank = Math.min(rank, 2);
        }
    }

    return rank;
};

export { ArtistSearchIndex, parseSearchName };
export type { IndexLimits };
