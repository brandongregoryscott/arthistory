import type { ApiError } from "./api-error.js";

type ApiSuccessResponse<TData> = {
    data: TData;
    error: null;
};

type ApiErrorResponse = {
    data: null;
    error: ApiError;
};

type ApiResponse<TData> = ApiErrorResponse | ApiSuccessResponse<TData>;

export type { ApiErrorResponse, ApiResponse, ApiSuccessResponse };
