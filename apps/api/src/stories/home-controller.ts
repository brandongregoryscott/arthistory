import type { Request, Response } from "express";
import { homeService } from ".";
import { ok } from "../utilities/responses";

class HomeController {
    static async get(_request: Request, response: Response): Promise<Response> {
        return ok(response, await homeService.get());
    }
}

export { HomeController };
