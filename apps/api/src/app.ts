import type { Request, Response } from "express";
import {
    SEARCH_ARTISTS_BY_NAME_ROUTE,
    REQUEST_ARTIST_ROUTE,
    LIST_ARTIST_SNAPSHOTS_ROUTE,
    GET_ARTIST_BY_SLUG_ROUTE,
    GET_ARTIST_SNAPSHOTS_ROUTE,
    LIST_ARTISTS_ROUTE,
    LIST_SONG_SNAPSHOTS_ROUTE,
    GET_HOME_ROUTE,
    GET_LATEST_META_ROUTE,
    GET_SHARED_ARTIST_IMAGE_ROUTE,
    GET_SHARED_ARTIST_PAGE_ROUTE,
} from "@repo/common";
import cors from "cors";
import express from "express";
import { ArtistController } from "./artists/artist-controller";
import { config } from "./config";
import { createMetrics } from "./create-metrics";
import { errorHandler } from "./error-handler";
import { requestLogging } from "./logger";
import { MetaController } from "./meta/meta-controller";
import { ShareController } from "./share/share-controller";
import { HomeController } from "./stories/home-controller";
import { rateLimiters } from "./utilities/rate-limiters";

const app = express();

const metrics = createMetrics();

app.set("trust proxy", config.TRUST_PROXY_HOPS);

app.use(requestLogging());
app.use(metrics.middleware);
app.use(express.json());
app.use(cors());

app.get("/health", (_request: Request, response: Response): Response =>
    response.json({ ok: true })
);

// Before the limiter: the web host proxies every visit to an artist page here, from a few addresses.
app.get(GET_SHARED_ARTIST_PAGE_ROUTE, ShareController.getArtistPage);

app.get(GET_SHARED_ARTIST_IMAGE_ROUTE, ShareController.getArtistImage);

app.use(rateLimiters.read);

app.get(GET_HOME_ROUTE, HomeController.get);

app.get(GET_LATEST_META_ROUTE, MetaController.latest);

app.post(
    REQUEST_ARTIST_ROUTE,
    rateLimiters.request,
    ArtistController.requestArtist
);

app.get(SEARCH_ARTISTS_BY_NAME_ROUTE, ArtistController.searchArtistsByName);

// Before the routes with an :id, which would match an artist called "snapshots".
app.get(GET_ARTIST_BY_SLUG_ROUTE, ArtistController.getArtistBySlug);

app.get(GET_ARTIST_SNAPSHOTS_ROUTE, ArtistController.getArtistSnapshots);

app.get(LIST_SONG_SNAPSHOTS_ROUTE, ArtistController.listSongSnapshots);

app.get(LIST_ARTISTS_ROUTE, ArtistController.listArtists);

app.get(LIST_ARTIST_SNAPSHOTS_ROUTE, ArtistController.listArtistSnapshots);

app.use(errorHandler);

export { app, metrics };
