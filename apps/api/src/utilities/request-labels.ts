import type { Request } from "express";
import { isString } from "lodash-es";

const METHODS = new Set([
    "GET",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "HEAD",
    "OPTIONS",
]);

/** Describes requests in logs and metrics, from a fixed set of values that can't hold anything private. */
class RequestLabels {
    static getMethod(request: Request): string {
        return METHODS.has(request.method) ? request.method : "OTHER";
    }

    /** Only the registered template is safe: raw paths can contain credentials. */
    static getRoute(request?: Request): string {
        const path = (request?.route as { path?: unknown } | undefined)?.path;

        return isString(path) ? path : "__unmatched__";
    }
}

export { RequestLabels };
