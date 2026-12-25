import express from "express";
import { afterEach, describe, expect, it } from "vitest";
import { TestServers } from "../test/test-servers";
import { createMetrics } from "./create-metrics";

const servers = new TestServers();

describe("createMetrics", () => {
    afterEach(async () => {
        await servers.close();
    });

    it("aggregates request latency by template and status without leaking identifiers or secrets", async () => {
        const metrics = createMetrics();
        const app = express();

        app.use(metrics.middleware);

        app.get("/artists/:id/snapshots", (_req, res) => res.status(503).end());

        const origin = await servers.listen(app);
        const endpoint = await servers.listen(metrics.app);

        await fetch(
            `${origin}/artists/private-artist/snapshots?query=private-query`,
            {
                headers: { Authorization: "Bearer private-token" },
            }
        );
        await fetch(`${origin}/artists/another-artist/snapshots`);

        const response = await fetch(`${endpoint}/metrics`);
        const text = await response.text();

        expect(response.status).toBe(200);
        expect(response.headers.get("content-type") ?? "").toMatch(
            /text\/plain/
        );
        expect(text).toContain(
            'http_request_duration_seconds_count{method="GET",route="/artists/:id/snapshots",status_code="503"} 2'
        );
        expect(text).toContain(
            'http_request_duration_seconds_bucket{le="0.005",'
        );
        expect(text).toContain("process_resident_memory_bytes");
        expect(text).toContain("nodejs_eventloop_lag_p99_seconds");

        for (const secret of [
            "private-artist",
            "another-artist",
            "private-query",
            "private-token",
        ]) {
            expect(text, secret).not.toContain(secret);
        }
    });

    it("bounds labels for unmatched paths and unusual methods", async () => {
        const metrics = createMetrics();
        const app = express();

        app.use(metrics.middleware);

        const origin = await servers.listen(app);

        await fetch(`${origin}/first-private-path`);
        await fetch(`${origin}/second-private-path`);
        await fetch(`${origin}/custom-private-path`, {
            method: "PROPFIND",
        });

        const text = await metrics.registry.metrics();

        expect(text).toContain(
            'http_request_duration_seconds_count{method="GET",route="__unmatched__",status_code="404"} 2'
        );
        expect(text).toContain(
            'http_request_duration_seconds_count{method="OTHER",route="__unmatched__",status_code="404"} 1'
        );
        expect(text).not.toContain("private-path");
        expect(text).not.toContain("PROPFIND");
    });

    it("excludes health probes and metrics scrapes", async () => {
        const metrics = createMetrics();
        const app = express();

        app.use(metrics.middleware);

        app.get("/health", (_req, res) => res.status(503).end());

        const origin = await servers.listen(app);
        const endpoint = await servers.listen(metrics.app);

        await fetch(`${origin}/health`);
        await fetch(`${endpoint}/metrics`);

        const text = await metrics.registry.metrics();

        expect(text).not.toContain("http_request_duration_seconds_count{");
        expect(text).toContain("process_resident_memory_bytes");
    });

    it("isolates observations between registries", async () => {
        const first = createMetrics();
        const second = createMetrics();
        const app = express();

        app.use(first.middleware);

        const origin = await servers.listen(app);

        await fetch(`${origin}/unknown`);

        const firstText = await first.registry.metrics();
        const secondText = await second.registry.metrics();

        expect(firstText).toContain('route="__unmatched__"');
        expect(secondText).not.toContain(
            "http_request_duration_seconds_count{"
        );
    });
});
