import type { Request, Response } from "express";
import {
    SEARCH_ARTISTS_BY_NAME_ROUTE,
    REQUEST_ARTIST_ROUTE,
    LIST_ARTIST_SNAPSHOTS_ROUTE,
    GET_ARTIST_SNAPSHOTS_ROUTE,
    LIST_ARTISTS_ROUTE,
    LIST_SONG_SNAPSHOTS_ROUTE,
    GET_HOME_ROUTE,
    GET_LATEST_META_ROUTE,
} from "@repo/common";
import cors from "cors";
import express from "express";
import { ArtistsController } from "./artists/artist-controller";
import { TRUST_PROXY_HOPS } from "./config";
import { errorHandler } from "./error-handler";
import { requestLogging } from "./logging";
import { MetaController } from "./meta/meta-controller";
import { createMetrics } from "./metrics";
import { HomeController } from "./stories/home-controller";
import { readRateLimiter, requestRateLimiter } from "./utilities/rate-limiter";

const app = express();

const metrics = createMetrics();

app.set("trust proxy", TRUST_PROXY_HOPS);

app.use(requestLogging());
app.use(metrics.middleware);
app.use(express.json());
app.use(cors());

app.get("/health", (_request: Request, response: Response): Response =>
    response.json({ ok: true })
);

app.use(readRateLimiter);

app.get(GET_HOME_ROUTE, HomeController.get);

app.get(GET_LATEST_META_ROUTE, MetaController.latest);

app.post(
    REQUEST_ARTIST_ROUTE,
    requestRateLimiter,
    ArtistsController.requestArtist
);

app.get(SEARCH_ARTISTS_BY_NAME_ROUTE, ArtistsController.searchArtistsByName);

app.get(GET_ARTIST_SNAPSHOTS_ROUTE, ArtistsController.getArtistSnapshots);

app.get(LIST_SONG_SNAPSHOTS_ROUTE, ArtistsController.listSongSnapshots);

app.get(LIST_ARTISTS_ROUTE, ArtistsController.listArtists);

app.get(LIST_ARTIST_SNAPSHOTS_ROUTE, ArtistsController.listArtistSnapshots);

app.use(errorHandler);

export { app, metrics };
