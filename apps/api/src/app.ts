import "reflect-metadata";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { NestFactory } from "@nestjs/core";
import { ExpressAdapter } from "@nestjs/platform-express";
import express from "express";
import { ApiExceptionFilter } from "./api-exception-filter";
import { AppModule } from "./app-module";
import { config } from "./config";
import { createMetrics } from "./create-metrics";
import { requestLogging } from "./logging/request-logging";

/** Modules load their data and start their jobs once the app is initialized, which listening does. */
const createApp = async () => {
    const app = express();
    const metrics = createMetrics();

    app.set("trust proxy", config.TRUST_PROXY_HOPS);

    app.use(requestLogging());
    app.use(metrics.middleware);
    app.use(express.json());

    const nest = await NestFactory.create<NestExpressApplication>(
        AppModule,
        new ExpressAdapter(app),
        // Startup errors are thrown for the server to log, instead of ending the process.
        { abortOnError: false, bodyParser: false, logger: false }
    );

    nest.enableCors();
    nest.useGlobalFilters(new ApiExceptionFilter());

    return { app, metrics, nest };
};

// eslint-disable-next-line collation/export-matches-filename
export { createApp };
