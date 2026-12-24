import { DEFAULT_ARTIST_IDS } from "@repo/common";
import { uniq } from "lodash";

const MAX_COMPARED_ARTISTS = 10;

const SPOTIFY_ID = /^[\dA-Za-z]{22}$/;

/** Reads the artists from a shared link. An empty list means they were all removed. */
const parseComparedIds = (ids: string | undefined): string[] => {
    if (ids === undefined) {
        return DEFAULT_ARTIST_IDS;
    }

    return uniq(ids.split(","))
        .filter((id) => SPOTIFY_ID.test(id))
        .slice(0, MAX_COMPARED_ARTISTS);
};

export { MAX_COMPARED_ARTISTS, parseComparedIds };
