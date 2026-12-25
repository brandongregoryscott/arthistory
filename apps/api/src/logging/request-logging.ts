import type { Request, RequestHandler, Response } from "express";
import type { ServerResponse } from "node:http";
import type { Logger } from "pino";
import { isNil } from "lodash-es";
import { randomUUID } from "node:crypto";
import { RequestLabels } from "../utilities/request-labels";
import { logger } from "./logger";
import { RequestContext } from "./request-context";

declare global {
    namespace Express {
        // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
        interface Request {
            logger: Logger;
        }
    }
}

type RequestState = {
    done: boolean;
    failed: boolean;
    logger: Logger;
    request: Request;
    start: bigint;
};

const requests = new WeakMap<ServerResponse, RequestState>();

const requestLogging =
    (root: Logger = logger): RequestHandler =>
    (request, response, next) => {
        const requestId = randomUUID();
        const log = root.child({
            method: RequestLabels.getMethod(request),
            requestId,
        });

        request.logger = log;
        response.setHeader("X-Request-Id", requestId);

        const state: RequestState = {
            done: false,
            failed: false,
            logger: log,
            request,
            start: process.hrtime.bigint(),
        };

        requests.set(response, state);

        const complete = () => logCompletion(state, response);

        response.once("finish", complete);
        response.once("close", complete);

        response.once("error", (error) => {
            if (!state.done) {
                logRequestError(response, error);
            }
        });

        RequestContext.run({ request, requestId }, () => next());
    };

const logRequestError = (response: Response, error: unknown): void => {
    const state = requests.get(response);

    if (!isNil(state)) {
        state.failed = true;
    }

    const log = state?.logger ?? response.req?.logger ?? logger;
    const event = "request.failed";

    log.error(
        { err: error, event, route: RequestLabels.getRoute(response.req) },
        event
    );
};

const logCompletion = (state: RequestState, response: ServerResponse): void => {
    if (state.done) {
        return;
    }

    state.done = true;
    requests.delete(response);

    const aborted = !response.writableFinished;
    const event = aborted ? "request.aborted" : "request.completed";

    state.logger[getCompletionLevel(state, response)](
        {
            aborted,
            durationMs: Number(process.hrtime.bigint() - state.start) / 1e6,
            event,
            route: RequestLabels.getRoute(state.request),
            statusCode: response.statusCode,
        },
        event
    );
};

const getCompletionLevel = (
    state: RequestState,
    response: ServerResponse
): "debug" | "error" | "info" | "warn" => {
    if (state.failed || response.statusCode >= 500) {
        return "error";
    }

    if (!response.writableFinished || response.statusCode >= 400) {
        return "warn";
    }

    if (state.request.path === "/health" || state.request.path === "/ready") {
        return "debug";
    }

    return "info";
};

export { logRequestError, requestLogging };
