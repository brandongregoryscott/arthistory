import type { Response } from "express";
import { Controller, Get, Inject, Param, Res } from "@nestjs/common";
import {
    GET_SHARED_ARTIST_IMAGE_ROUTE,
    GET_SHARED_ARTIST_PAGE_ROUTE,
    NotFoundError,
} from "@repo/common";
import { logRequestError } from "../logging/request-logging";
import { parseArtistId } from "../utilities/parse-artist-id";
import { ShareService } from "./share-service";

/** Link previews may be refreshed while they're shown, so the card can be kept a while. */
const IMAGE_MAX_AGE_SECONDS = 24 * 60 * 60;

/** Sends its own responses, because Nest's `@Header` would let errors be cached too. */
@Controller()
class ShareController {
    readonly #shareService: ShareService;

    constructor(@Inject(ShareService) shareService: ShareService) {
        this.#shareService = shareService;
    }

    @Get(GET_SHARED_ARTIST_IMAGE_ROUTE)
    async getArtistImage(
        @Param("id") id: string,
        @Res() response: Response
    ): Promise<void> {
        const image = await this.#shareService.getImage(parseArtistId(id));

        if (image === undefined) {
            throw new NotFoundError("This artist isn't tracked.");
        }

        response
            .status(200)
            .type("png")
            .setHeader(
                "Cache-Control",
                `public, max-age=${IMAGE_MAX_AGE_SECONDS}`
            )
            .send(Buffer.from(image));
    }

    @Get(GET_SHARED_ARTIST_PAGE_ROUTE)
    async getArtistPage(
        @Param("id") idOrSlug: string,
        @Res() response: Response
    ): Promise<void> {
        const page = await this.#shareService.getPage(idOrSlug, (error) =>
            logRequestError(response, error)
        );

        // The web app's own page is never cached, since each deploy renames its assets.
        response
            .status(200)
            .type("html")
            .setHeader("Cache-Control", "no-cache")
            .send(page);
    }
}

export { ShareController };
