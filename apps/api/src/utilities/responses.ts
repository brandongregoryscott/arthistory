import type { ApiError, ApiErrorResponse } from "@repo/common";
import type { Response } from "express";
import { UnhandledError } from "@repo/common";

class Responses {
    static badRequest(
        response: Response,
        error: ApiError
    ): Response<ApiErrorResponse> {
        return sendError(response, 400, error);
    }

    static internalError(response: Response): Response<ApiErrorResponse> {
        return sendError(response, 500, new UnhandledError());
    }

    static notFound(
        response: Response,
        error: ApiError
    ): Response<ApiErrorResponse> {
        return sendError(response, 404, error);
    }

    static tooManyRequests(
        response: Response,
        error: ApiError
    ): Response<ApiErrorResponse> {
        return sendError(response, 429, error);
    }
}

const sendError = (
    response: Response,
    status: number,
    error: ApiError
): Response<ApiErrorResponse> =>
    response.status(status).json({
        data: null,
        error: { message: error.message, name: error.name },
    });

export { Responses };
