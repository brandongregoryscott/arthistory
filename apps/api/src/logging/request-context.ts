import type { Request } from "express";
import type { Logger } from "pino";
import { isNil } from "lodash-es";
import { AsyncLocalStorage } from "node:async_hooks";
import { RequestLabels } from "../utilities/request-labels";

type ActiveRequest = { request: Request; requestId: string };

type ContextFields = { method?: string; requestId?: string; route?: string };

const storage = new AsyncLocalStorage<ActiveRequest>();

/** Follows each request through async code, so anything logged along the way can be traced to it. */
class RequestContext {
    /** Leaves out what the logger already includes in every line. */
    static getFields(logger: Logger): ContextFields {
        const active = storage.getStore();

        if (isNil(active)) {
            return {};
        }

        const bound = logger.bindings();
        const result: ContextFields = {
            route: RequestLabels.getRoute(active.request),
        };

        if (isNil(bound.method)) {
            result.method = RequestLabels.getMethod(active.request);
        }

        if (isNil(bound.requestId)) {
            result.requestId = active.requestId;
        }

        return result;
    }

    static run(active: ActiveRequest, callback: () => void) {
        storage.run(active, callback);
    }
}

export { RequestContext };
