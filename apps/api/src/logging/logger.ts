import type { DestinationStream, Logger } from "pino";
import { isEmpty, isNil } from "lodash-es";
import pino from "pino";
import { RequestContext } from "./request-context";
import { toSafeError } from "./to-safe-error";

const logger = createLogger("arthistory-api");

function createLogger(
    service: string,
    destination?: DestinationStream,
    env: NodeJS.ProcessEnv = process.env
): Logger {
    return pino(
        {
            base: {
                environment: env.APP_ENV ?? env.NODE_ENV ?? "development",
                service,
                version:
                    [env.SOURCE_COMMIT, env.APP_VERSION].find(
                        (value) => !isNil(value) && !isEmpty(value.trim())
                    ) ?? "unknown",
            },
            formatters: { level: (level) => ({ level }) },
            level: env.LOG_LEVEL ?? "info",
            mixin: (_object, _level, instance) =>
                RequestContext.getFields(instance),
            redact: {
                paths: [
                    "authorization",
                    "cookie",
                    "password",
                    "token",
                    "secret",
                    "clientSecret",
                    "headers",
                    "body",
                    "url",
                    "path",
                    "originalUrl",
                    "*.authorization",
                    "*.cookie",
                    "*.password",
                    "*.token",
                    "*.secret",
                    "*.clientSecret",
                    "*.headers",
                    "*.body",
                    "*.url",
                    "*.originalUrl",
                ],
                remove: true,
            },
            serializers: {
                cause: toSafeError,
                err: toSafeError,
                error: toSafeError,
                req: () => undefined,
                request: () => undefined,
                res: () => undefined,
                response: () => undefined,
            },
            timestamp: pino.stdTimeFunctions.isoTime,
        },
        destination
    );
}

export { createLogger, logger };
