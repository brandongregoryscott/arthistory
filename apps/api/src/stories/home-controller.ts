import type { Request, Response } from "express";
import { homeService } from ".";
import { Responses } from "../utilities/responses";

class HomeController {
    static async get(_request: Request, response: Response): Promise<Response> {
        return Responses.ok(response, await homeService.get());
    }
}

export { HomeController };
