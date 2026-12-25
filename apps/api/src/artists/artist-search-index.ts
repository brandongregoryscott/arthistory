import type { ArtistWithTrackingStatus } from "@repo/common";
import type { FuseSortFunctionArg } from "fuse.js";
import { isSpotifyId, ValidationError } from "@repo/common";
import Fuse from "fuse.js";
import { isArray, isBoolean, isString, uniq, isEmpty } from "lodash-es";
import { isPocketbaseRecordId } from "../utilities/is-pocketbase-record-id";

type IndexLimits = {
    maxArtists?: number;
    maxNames?: number;
    maxTextBytes?: number;
};

type ArtistRecord = {
    aliases: null | string[];
    displayName: string;
    id: string;
    /** Empty until the artist has a name. */
    slug: string;
    spotifyId: string;
    syncEnabled: boolean;
};

type IndexedArtist = {
    artist: ArtistRecord;
    hasHistory: boolean;
    names: string[];
};

/** The fields to request from Pocketbase for an `ArtistRecord`. */
const ARTIST_RECORD_FIELDS =
    "id,spotifyId,slug,displayName,aliases,syncEnabled";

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
        let named = 0;

        for (const entry of this.#artists.values()) {
            if (!isEmpty(entry.artist.displayName.trim())) {
                named++;
            }
        }

        return {
            artists: this.#artists.size,
            named,
            unresolved: this.#artists.size - named,
        };
    }

    add(record: ArtistRecord) {
        const aliases = record.aliases ?? [];

        if (
            !isPocketbaseRecordId(record.id) ||
            !isSpotifyId(record.spotifyId) ||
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

        if (!isEmpty(record.slug)) {
            this.#slugs.set(record.slug, entry);
        }

        this.#fuse = undefined;
    }

    findBySlug(slug: string): ArtistWithTrackingStatus | undefined {
        const entry = this.#slugs.get(slug);

        return entry === undefined
            ? undefined
            : toArtist(entry.artist, entry.hasHistory);
    }

    finish() {
        // sortBy compares code points, which would misplace accented and lowercase names.
        // eslint-disable-next-line collation/prefer-lodash
        const entries = [...this.#artists.values()].sort((left, right) => {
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

    list(ids: string[]): Record<string, ArtistWithTrackingStatus> {
        const result: Record<string, ArtistWithTrackingStatus> = {};

        for (const id of ids) {
            const entry = this.#artists.get(id);

            if (entry != null) {
                result[id] = toArtist(entry.artist, entry.hasHistory);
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

    search(input: string): ArtistWithTrackingStatus[] {
        const query = normalizeSearchQuery(input);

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

const normalizeSearchQuery = (input: unknown) => {
    if (!isString(input) || input.length > MAX_QUERY_LENGTH) {
        throw new ValidationError(
            `Search name must be a string of at most ${MAX_QUERY_LENGTH} characters.`
        );
    }

    return normalizeArtistName(input);
};

const toArtist = (
    artist: ArtistRecord,
    hasHistory = false
): ArtistWithTrackingStatus => ({
    external_urls: {
        spotify: `https://open.spotify.com/artist/${artist.spotifyId}`,
    },
    followers: { href: null, total: null },
    genres: [],
    hasHistory,
    id: artist.spotifyId,
    images: [],
    isTracked: hasHistory,
    name: isEmpty(artist.displayName.trim())
        ? artist.spotifyId
        : artist.displayName,
    popularity: null,
    slug: isEmpty(artist.slug) ? undefined : artist.slug,
    syncEnabled: artist.syncEnabled,
    uri: `spotify:artist:${artist.spotifyId}`,
});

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

export {
    ARTIST_RECORD_FIELDS,
    ArtistSearchIndex,
    MAX_INDEX_ARTISTS,
    normalizeSearchQuery,
    toArtist,
};
export type { ArtistRecord, IndexLimits };
