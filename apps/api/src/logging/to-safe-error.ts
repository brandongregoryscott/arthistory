import { isEmpty, isError, isNumber, isString } from "lodash-es";

// Exception messages and SDK payloads can echo credentials or request bodies.
// Keep the error type, HTTP status, and source frames; never serialize the object.
type SafeError = {
    cause?: SafeError;
    code?: string;
    stack?: string;
    status?: number;
    type: string;
};

const SAFE_ERROR_CODES = new Set([
    "EADDRINUSE",
    "EADDRNOTAVAIL",
    "EACCES",
    "ECONNREFUSED",
    "ECONNRESET",
    "ETIMEDOUT",
    "ENOTFOUND",
    "EPIPE",
    "ENOENT",
    "SQLITE_BUSY",
    "SQLITE_CONSTRAINT",
    "SQLITE_ERROR",
]);

const toSafeError = (value: unknown, depth = 0): SafeError => {
    if (!isError(value)) {
        return { type: "NonError" };
    }

    const result: SafeError = {
        stack: sanitizeStack(value),
        type: value.constructor.name,
    };

    if (
        "status" in value &&
        isNumber(value.status) &&
        value.status >= 100 &&
        value.status <= 599
    ) {
        result.status = value.status;
    }

    if (
        "code" in value &&
        isString(value.code) &&
        SAFE_ERROR_CODES.has(value.code)
    ) {
        result.code = value.code;
    }

    if (depth < 3 && "cause" in value && isError(value.cause)) {
        result.cause = toSafeError(value.cause, depth + 1);
    }

    return result;
};

const sanitizeSourceLocation = (location: string): string => {
    try {
        const url = new URL(location);

        if (url.protocol !== "file:") {
            return `${url.origin}/[source]`;
        }

        const origin = url.origin === "null" ? "file://" : url.origin;

        return `${origin}${url.pathname}`;
    } catch {
        return "[source]";
    }
};

const sanitizeStackFrame = (frame: string): string =>
    frame
        .replace(/(?:https?|file):\/\/[^\s)]+/g, sanitizeSourceLocation)
        .slice(0, 1000);

const sanitizeStack = (error: Error): string | undefined => {
    const prefix = isEmpty(error.message)
        ? error.name
        : `${error.name}: ${error.message}`;

    if (!isString(error.stack) || !error.stack.startsWith(prefix)) {
        return undefined;
    }

    return error.stack
        .slice(prefix.length)
        .split("\n")
        .filter((frame) => /^\s+at /.test(frame))
        .slice(0, 20)
        .map(sanitizeStackFrame)
        .join("\n");
};

export { toSafeError };
