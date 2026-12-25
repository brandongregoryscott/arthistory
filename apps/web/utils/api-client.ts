import type { ApiResponse } from "@repo/common";
import { ErrorName, isApiError } from "@repo/common";
import { isEmpty } from "lodash-es";
import { config } from "@/utils/config";

type RequestOptions = {
    /** Fills in the route's `:name` parts. */
    params?: Record<string, string>;
    query?: Record<string, string>;
    /** One of the route constants. */
    route: string;
};

/** Returns the data from the API's responses, and throws an `Error` for everything else. */
class ApiClient {
    static async get<T>(options: RequestOptions): Promise<T> {
        return request<T>(options);
    }

    static async post<T>(options: RequestOptions): Promise<T> {
        return request<T>(options, { method: "POST" });
    }
}

const request = async <T>(
    options: RequestOptions,
    init?: RequestInit
): Promise<T> => {
    const response = await fetch(
        `${config.API_URL}${buildPath(options)}`,
        init
    );
    const body = await readBody<T>(response);

    if (!response.ok || body === undefined || body.error !== null) {
        throw toError(body?.error, response.status);
    }

    return body.data;
};

const buildPath = (options: RequestOptions) => {
    const { params = {}, query = {}, route } = options;
    const path = route.replace(/:(\w+)/g, (_match, name: string) =>
        encodeURIComponent(params[name] ?? "")
    );

    return isEmpty(query) ? path : `${path}?${new URLSearchParams(query)}`;
};

/** Undefined when the body isn't JSON, like the error page a proxy sends while the API is down. */
const readBody = async <T>(
    response: Response
): Promise<ApiResponse<T> | undefined> => {
    try {
        return (await response.json()) as ApiResponse<T>;
    } catch {
        return undefined;
    }
};

const toError = (error: unknown, status: number): Error =>
    isApiError(error)
        ? Object.assign(new Error(error.message), { name: error.name })
        : Object.assign(new Error(`The API returned HTTP ${status}.`), {
              name: ErrorName.ERROR_UNHANDLED,
          });

export { ApiClient };
