import type {
    ApiError,
    ApiErrorResponse,
    ApiSuccessResponse,
} from "@repo/common";
import type { Response } from "express";
import { UnhandledError } from "@repo/common";

class Responses {
    static badRequest(
        response: Response,
        error: ApiError
    ): Response<ApiErrorResponse> {
        return sendError(response, 400, error);
    }

    static conflict(
        response: Response,
        error: ApiError
    ): Response<ApiErrorResponse> {
        return sendError(response, 409, error);
    }

    static created<T>(
        response: Response,
        data: T
    ): Response<ApiSuccessResponse<T>> {
        return response.status(201).json({ data, error: null });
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

    static ok<T>(response: Response, data: T): Response<ApiSuccessResponse<T>> {
        return response.status(200).json({ data, error: null });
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
