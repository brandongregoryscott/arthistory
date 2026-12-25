import type { DataRecord, SyncApp } from "./sync-app.js";

const MAX_BASE_LENGTH = 80;

/** Letters that don't break down into a plain letter and an accent. */
const PLAIN_LETTERS: Record<string, string> = {
    $: "s",
    æ: "ae",
    đ: "d",
    ð: "d",
    ı: "i",
    ł: "l",
    ø: "o",
    œ: "oe",
    ß: "ss",
    þ: "th",
};

/** Adds a number when the slug is taken: "luna", then "luna-2". */
const createSlug = (
    name: string,
    isTaken: (slug: string) => boolean
): string => {
    const base = slugify(name);

    if (base === "") {
        return "";
    }

    let slug = base;

    // Links also accept Spotify IDs, so a slug can't look like one.
    for (
        let number = 2;
        /^[a-z0-9]{22}$/.test(slug) || isTaken(slug);
        number += 1
    ) {
        slug = `${base}-${number}`;
    }

    return slug;
};

/** Gives an artist a slug once they have a name. It then stays the same through renames, so links keep working. */
const assignSlug = (app: SyncApp, artist: DataRecord) => {
    if (artist.getString("slug") !== "") {
        return;
    }

    artist.set(
        "slug",
        createSlug(
            artist.getString("displayName"),
            (slug) =>
                app.findRecordsByFilter("artists", "slug = {:slug}", "", 1, 0, {
                    slug,
                }).length > 0
        )
    );
};

/** Keeps letters from every script. Empty for names that are only symbols. */
const slugify = (name: string): string =>
    Array.from(
        name
            .normalize("NFKD")
            // After NFKD, which can add capitals: "™" becomes "TM".
            .toLowerCase()
            // Only accents on Latin letters, since other scripts change meaning without their marks.
            .replace(/([a-z])[\u0300-\u036f]+/g, "$1")
            .normalize("NFC")
            .replace(/[$æðøþđıłœß]/g, (letter) => PLAIN_LETTERS[letter] ?? "")
            .replace(/['’‘`]/g, "")
            .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
            .replace(/^-/, "")
    )
        .slice(0, MAX_BASE_LENGTH)
        .join("")
        .replace(/-$/, "");

// Pocketbase handlers load this module as a namespace.
// eslint-disable-next-line collation/export-matches-filename
export { assignSlug, createSlug };
export type { SyncApp };
