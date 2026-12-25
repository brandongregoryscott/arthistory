import type { Request, Response } from "express";
import { ErrorName } from "@repo/common";
import rateLimit from "express-rate-limit";
import { Responses } from "./responses";

const ONE_HOUR_IN_MS = 60 * 60 * 1000;

const rateLimiters = {
    read: createHourlyLimiter(1000),
    /** Every request can read a Spotify page and adds to the weekly sync, so this is much lower. */
    request: createHourlyLimiter(30),
};

function createHourlyLimiter(max: number) {
    return rateLimit({
        max,
        message: (_request: Request, response: Response) =>
            Responses.tooManyRequests(response, {
                message:
                    "You've sent too many requests in a short period of time. Please try again later.",
                name: ErrorName.ERROR_RATE_LIMIT,
            }),
        standardHeaders: true,
        windowMs: ONE_HOUR_IN_MS,
    });
}

export { rateLimiters };
