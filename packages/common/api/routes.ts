const GET_HOME_ROUTE = "/home";

const GET_LATEST_META_ROUTE = "/meta/latest";

// render.yaml sends the web app's /artists/:id pages and preview images to these, so keep them in step.
const GET_SHARED_ARTIST_PAGE_ROUTE = "/share/artists/:id";

const GET_SHARED_ARTIST_IMAGE_ROUTE = "/share/artists/:id/preview.png";

const REQUEST_ARTIST_ROUTE = "/artists/:id/request";

const SEARCH_ARTISTS_BY_NAME_ROUTE = "/artists/search";

const GET_ARTIST_SNAPSHOTS_ROUTE = "/artists/:id/snapshots";

// Kept apart from /artists/:id, since an artist could be called "search" or "snapshots".
const GET_ARTIST_BY_SLUG_ROUTE = "/artists/slugs/:slug";

const LIST_ARTISTS_ROUTE = "/artists";

const LIST_ARTIST_SNAPSHOTS_ROUTE = "/artists/snapshots";

const LIST_SONG_SNAPSHOTS_ROUTE = "/artists/:id/songs/snapshots";

// eslint-disable-next-line collation/export-matches-filename
export {
    GET_ARTIST_BY_SLUG_ROUTE,
    GET_ARTIST_SNAPSHOTS_ROUTE,
    GET_HOME_ROUTE,
    GET_LATEST_META_ROUTE,
    GET_SHARED_ARTIST_IMAGE_ROUTE,
    GET_SHARED_ARTIST_PAGE_ROUTE,
    LIST_ARTIST_SNAPSHOTS_ROUTE,
    LIST_ARTISTS_ROUTE,
    LIST_SONG_SNAPSHOTS_ROUTE,
    REQUEST_ARTIST_ROUTE,
    SEARCH_ARTISTS_BY_NAME_ROUTE,
};
