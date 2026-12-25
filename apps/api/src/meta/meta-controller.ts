import type { Request, Response } from "express";
import { NotFoundError } from "@repo/common";
import { artistSnapshotStore } from "../snapshots";
import { Responses } from "../utilities/responses";

class MetaController {
    static async latest(
        _request: Request,
        response: Response
    ): Promise<Response> {
        const latest = await artistSnapshotStore.latest();

        if (latest == null) {
            return Responses.notFound(
                response,
                new NotFoundError("Latest data could not be read")
            );
        }

        return Responses.ok(response, latest);
    }
}

export { MetaController };
