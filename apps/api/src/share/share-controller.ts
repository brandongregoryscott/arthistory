import type { Request, Response } from "express";
import { isSpotifyId, NotFoundError, ValidationError } from "@repo/common";
import { shareService } from ".";
import { logRequestError } from "../logger";
import { Responses } from "../utilities/responses";

/** Link previews may be refreshed while they're shown, so the card can be kept a while. */
const IMAGE_MAX_AGE_SECONDS = 24 * 60 * 60;

class ShareController {
    static async getArtistImage(
        request: Request,
        response: Response
    ): Promise<Response> {
        const id = parseArtistId(request.params.id);
        const image = await shareService.getImage(id);

        if (image === undefined) {
            return Responses.notFound(
                response,
                new NotFoundError("This artist isn't tracked.")
            );
        }

        return response
            .status(200)
            .type("png")
            .setHeader(
                "Cache-Control",
                `public, max-age=${IMAGE_MAX_AGE_SECONDS}`
            )
            .send(Buffer.from(image));
    }

    static async getArtistPage(
        request: Request,
        response: Response
    ): Promise<Response> {
        const page = await shareService.getPage(request.params.id, (error) =>
            logRequestError(response, error)
        );

        // The web app's own page is never cached, since each deploy renames its assets.
        return response
            .status(200)
            .type("html")
            .setHeader("Cache-Control", "no-cache")
            .send(page);
    }
}

const parseArtistId = (value: unknown): string => {
    if (!isSpotifyId(value)) {
        throw new ValidationError("Provide a Spotify artist ID.");
    }

    return value;
};

export { ShareController };
