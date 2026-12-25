import type {
    ArtistSnapshot,
    ArtistWithTrackingStatus,
    SnapshotResolution,
    SongHistoryObservation,
} from "@repo/common";
import {
    Controller,
    Get,
    HttpCode,
    Inject,
    Param,
    Post,
    Query,
    UseInterceptors,
} from "@nestjs/common";
import {
    GET_ARTIST_BY_SLUG_ROUTE,
    GET_ARTIST_SNAPSHOTS_ROUTE,
    isSnapshotResolution,
    isSpotifyId,
    LIST_ARTISTS_ROUTE,
    LIST_SONG_SNAPSHOTS_ROUTE,
    REQUEST_ARTIST_ROUTE,
    SEARCH_ARTISTS_BY_NAME_ROUTE,
    ValidationError,
} from "@repo/common";
import { isEmpty, isString, uniq } from "lodash-es";
import { ApiResponseInterceptor } from "../utilities/api-response-interceptor";
import { parseArtistId } from "../utilities/parse-artist-id";
import { parseSearchName } from "./artist-search-index";
import { ArtistService } from "./artist-service";

@Controller()
@UseInterceptors(ApiResponseInterceptor)
class ArtistController {
    readonly #artistService: ArtistService;

    constructor(@Inject(ArtistService) artistService: ArtistService) {
        this.#artistService = artistService;
    }

    // Has to stay above the routes with an :id, which would match an artist called "snapshots".
    @Get(GET_ARTIST_BY_SLUG_ROUTE)
    getArtistBySlug(@Param("slug") slug: string): ArtistWithTrackingStatus {
        return this.#artistService.getArtistBySlug(slug);
    }

    @Get(GET_ARTIST_SNAPSHOTS_ROUTE)
    async getArtistSnapshots(
        @Param("id") id: string,
        @Query("resolution") resolution: unknown
    ): Promise<ArtistSnapshot[]> {
        return this.#artistService.getArtistSnapshots({
            id: parseArtistId(id),
            resolution: parseResolution(resolution),
        });
    }

    @Get(LIST_ARTISTS_ROUTE)
    listArtists(
        @Query("ids") ids: unknown
    ): Record<string, ArtistWithTrackingStatus> {
        return this.#artistService.listArtists({ ids: parseArtistIds(ids) });
    }

    @Get(LIST_SONG_SNAPSHOTS_ROUTE)
    async listSongSnapshots(
        @Param("id") id: string
    ): Promise<SongHistoryObservation[]> {
        return this.#artistService.listSongSnapshots({ id: parseArtistId(id) });
    }

    @HttpCode(200)
    @Post(REQUEST_ARTIST_ROUTE)
    async requestArtist(
        @Param("id") id: string
    ): Promise<ArtistWithTrackingStatus> {
        return this.#artistService.trackArtist(parseArtistId(id));
    }

    @Get(SEARCH_ARTISTS_BY_NAME_ROUTE)
    searchArtistsByName(
        @Query("name") name: unknown
    ): ArtistWithTrackingStatus[] {
        return this.#artistService.searchArtists(parseSearchName(name));
    }
}

const parseArtistIds = (value: unknown) => {
    if (!isString(value) || value.length > 50 * 23) {
        throw new ValidationError("Provide comma-separated artist IDs.");
    }

    const ids = uniq(value.split(",").filter((id) => !isEmpty(id)));

    if (ids.length > 50 || ids.some((id) => !isSpotifyId(id))) {
        throw new ValidationError(
            "Provide at most 50 valid Spotify artist IDs."
        );
    }

    return ids;
};

const parseResolution = (value: unknown): SnapshotResolution => {
    if (value == null) {
        return "monthly";
    }

    if (!isSnapshotResolution(value)) {
        throw new ValidationError("Invalid snapshot resolution.");
    }

    return value;
};

export { ArtistController };
