import type { SnapshotResolution } from "@repo/common";
import type { Request, Response } from "express";
import {
    isSnapshotResolution,
    isSpotifyId,
    ValidationError,
} from "@repo/common";
import { isEmpty, isString, uniq } from "lodash-es";
import { parseArtistId } from "../utilities/parse-artist-id";
import { Responses } from "../utilities/responses";
import { normalizeSearchQuery } from "./artist-search-index";
import { ArtistService } from "./artist-service";

class ArtistController {
    static async getArtistBySlug(
        request: Request<{ slug: string }>,
        response: Response
    ): Promise<Response> {
        const artist = await ArtistService.getArtistBySlug(request.params.slug);

        return Responses.ok(response, artist);
    }

    static async getArtistSnapshots(
        request: Request,
        response: Response
    ): Promise<Response> {
        const id = parseArtistId(request.params.id);

        const resolution = parseResolution(request.query.resolution);

        const snapshots = await ArtistService.listArtistSnapshots({
            ids: [id],
            resolution,
        });

        return Responses.ok(response, snapshots);
    }

    static async listArtists(request: Request, response: Response) {
        const ids = parseArtistIds(request.query.ids);

        if (isEmpty(ids)) {
            return Responses.ok(response, {});
        }

        const artists = await ArtistService.listArtists({
            ids,
        });

        return Responses.ok(response, artists);
    }

    static async listArtistSnapshots(
        request: Request,
        response: Response
    ): Promise<Response> {
        const ids = parseArtistIds(request.query.ids);
        const resolution = parseResolution(request.query.resolution);

        if (isEmpty(ids)) {
            return Responses.ok(response, []);
        }

        const snapshots = await ArtistService.listArtistSnapshots({
            ids,
            resolution,
        });

        return Responses.ok(response, snapshots);
    }

    static async listSongSnapshots(
        request: Request,
        response: Response
    ): Promise<Response> {
        const id = parseArtistId(request.params.id);

        const snapshots = await ArtistService.listSongSnapshots({ id });

        return Responses.ok(response, snapshots);
    }

    static async requestArtist(
        request: Request,
        response: Response
    ): Promise<Response> {
        const id = parseArtistId(request.params.id);

        const artist = await ArtistService.trackArtist(id);

        return Responses.ok(response, artist);
    }

    static async searchArtistsByName(
        request: Request,
        response: Response
    ): Promise<Response> {
        normalizeSearchQuery(request.query.name);

        const artists = await ArtistService.searchArtists(
            request.query.name as string
        );

        return Responses.ok(response, artists);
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
