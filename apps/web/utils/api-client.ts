import type { ApiErrorResponse, ApiSuccessResponse } from "@repo/common";
import { config } from "@/utils/config";

const CONTENT_TYPE = "Content-Type";

const HEADERS = {
    [CONTENT_TYPE]: "application/json",
};

class ApiClient {
    static async delete<TBody, TResponse>(route: string, body: TBody) {
        return requestJson<TResponse>(route, {
            body: JSON.stringify(body),
            headers: HEADERS,
            method: "DELETE",
        });
    }

    static async get<T>(route: string): Promise<T> {
        return requestJson(route);
    }

    static async post<TBody, TResponse>(route: string, body: TBody) {
        return requestJson<TResponse>(route, {
            body: JSON.stringify(body),
            headers: HEADERS,
            method: "POST",
        });
    }

    static async put<TBody, TResponse>(route: string, body: TBody) {
        return requestJson<TResponse>(route, {
            body: JSON.stringify(body),
            headers: HEADERS,
            method: "PUT",
        });
    }
}

const requestJson = async <T>(
    route: string,
    options?: RequestInit
): Promise<T> => {
    const response = await fetch(`${config.API_URL}${route}`, options);

    if (!response.ok) {
        const { error } = (await response.json()) as ApiErrorResponse;

        throw error;
    }

    const result = (await response.json()) as ApiSuccessResponse<T>;

    return result as T;
};

export { ApiClient };
