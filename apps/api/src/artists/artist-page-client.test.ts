import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toSafeError } from "../logging/to-safe-error";
import {
    ArtistPageClient,
    ArtistPageHttpError,
    parseSpotifyArtistId,
} from "./artist-page-client";

const ID = "6lcwlkAjBPSKnFBZjjZFJs";

const FIXTURE = readFileSync(
    resolve(__dirname, "fixtures/artist.html"),
    "utf8"
);

const htmlResponse = (body: BodyInit) =>
    new Response(body, {
        headers: { "content-type": "text/html; charset=utf-8" },
    });

describe("artist-page-client", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    describe("parseSpotifyArtistId", () => {
        it.each([
            ID,
            `https://open.spotify.com/artist/${ID}`,
            `https://open.spotify.com/artist/${ID}/?si=example#fragment`,
        ])("accepts an artist ID or URL %s", (input) => {
            expect(parseSpotifyArtistId(input)).toBe(ID);
        });

        it.each([
            "invalid",
            `http://open.spotify.com/artist/${ID}`,
            `https://other.example/artist/${ID}`,
            `https://open.spotify.com/album/${ID}`,
            `https://user@open.spotify.com/artist/${ID}`,
            `https://open.spotify.com:9999/artist/${ID}`,
        ])("rejects unsupported input %s", (input) => {
            expect(() => parseSpotifyArtistId(input)).toThrow("artist ID");
        });
    });

    describe("ArtistPageClient", () => {
        it("requests one canonical public URL with a timeout and no redirect following", async () => {
            const fetch = vi.fn(async () => htmlResponse(FIXTURE));

            vi.stubGlobal("fetch", fetch);

            const timeout = vi.spyOn(AbortSignal, "timeout");

            const result = await new ArtistPageClient().read(
                `https://open.spotify.com/artist/${ID}?si=tracking`
            );

            expect(result.displayName).toBe("Alex G");
            expect(fetch).toHaveBeenCalledOnce();
            expect(fetch).toHaveBeenCalledWith(
                `https://open.spotify.com/artist/${ID}`,
                expect.objectContaining({
                    redirect: "manual",
                    signal: expect.any(AbortSignal),
                })
            );
            expect(timeout).toHaveBeenCalledWith(15000);
        });

        it("stops reading when asked to", async () => {
            const controller = new AbortController();
            const fetch = vi.fn(
                (_url: string, options: RequestInit) =>
                    new Promise<Response>((_resolve, reject) => {
                        options.signal?.addEventListener("abort", () =>
                            reject(new Error("aborted"))
                        );
                    })
            );

            vi.stubGlobal("fetch", fetch);

            const page = new ArtistPageClient().read(ID, {
                signal: controller.signal,
            });

            controller.abort();
            await expect(page).rejects.toThrow("aborted");
        });

        it("names HTTP errors without losing their stack in the logs", () => {
            const error = new ArtistPageHttpError({
                retryAfterMs: null,
                status: 429,
            });

            expect(String(error)).toBe(
                "ArtistPageHttpError: Artist page returned HTTP 429."
            );
            expect(toSafeError(error).stack).toContain(
                "artist-page-client.test.ts"
            );
        });

        it.each(["172800", new Date(Date.now() + 172800000).toUTCString()])(
            "reports throttling and Retry-After %s without retrying",
            async (retryAfter) => {
                const fetch = vi.fn(
                    async () =>
                        new Response("throttled", {
                            headers: { "retry-after": retryAfter },
                            status: 429,
                        })
                );

                vi.stubGlobal("fetch", fetch);

                const error = await new ArtistPageClient()
                    .read(ID)
                    .catch((error: unknown) => error);

                expect(error).toBeInstanceOf(ArtistPageHttpError);
                expect(error).toMatchObject({
                    retryAfterMs: expect.any(Number),
                    status: 429,
                });
                expect(
                    (error as ArtistPageHttpError).retryAfterMs
                ).toBeGreaterThan(172790000);
                expect(fetch).toHaveBeenCalledOnce();
            }
        );

        it("rejects a redirect without requesting its destination", async () => {
            const fetch = vi.fn(
                async () =>
                    new Response(null, {
                        headers: { location: "https://other.example/" },
                        status: 302,
                    })
            );

            vi.stubGlobal("fetch", fetch);

            await expect(new ArtistPageClient().read(ID)).rejects.toMatchObject(
                {
                    status: 302,
                }
            );

            expect(fetch).toHaveBeenCalledOnce();
        });

        it("reports an unknown retry delay and cancels an error body", async () => {
            const response = new Response("private upstream content", {
                status: 503,
            });
            const { body } = response;

            if (body == null) {
                throw new Error("Expected a response body.");
            }

            const cancel = vi.spyOn(body, "cancel");

            vi.stubGlobal(
                "fetch",
                vi.fn(async () => response)
            );

            await expect(new ArtistPageClient().read(ID)).rejects.toMatchObject(
                {
                    message: "Artist page returned HTTP 503.",
                    retryAfterMs: null,
                    status: 503,
                }
            );

            expect(cancel).toHaveBeenCalledOnce();
        });

        it("rejects a declared oversized body before reading it", async () => {
            const response = htmlResponse("unused");

            response.headers.set("content-length", String(3 * 1024 * 1024));
            vi.stubGlobal(
                "fetch",
                vi.fn(async () => response)
            );

            await expect(new ArtistPageClient().read(ID)).rejects.toThrow(
                "size limit"
            );

            expect(response.body?.locked).toBe(false);
        });

        it("bounds streamed bodies even when Content-Length is absent", async () => {
            const cancel = vi.fn();
            const body = new ReadableStream({
                cancel,
                start(controller) {
                    controller.enqueue(new Uint8Array(2 * 1024 * 1024 + 1));
                },
            });

            vi.stubGlobal(
                "fetch",
                vi.fn(async () => htmlResponse(body))
            );

            await expect(new ArtistPageClient().read(ID)).rejects.toThrow(
                "size limit"
            );

            expect(cancel).toHaveBeenCalledOnce();
        });

        it("rejects non-HTML responses and invalid IDs without following URLs", async () => {
            const fetch = vi.fn(async () => Response.json({}));

            vi.stubGlobal("fetch", fetch);

            await expect(new ArtistPageClient().read("bad")).rejects.toThrow(
                "artist ID"
            );
            expect(fetch).not.toHaveBeenCalled();
            await expect(new ArtistPageClient().read(ID)).rejects.toThrow(
                "must be HTML"
            );
        });

        it("does not retry a transport failure", async () => {
            const fetch = vi.fn(async () => {
                throw new Error("Connection lost");
            });

            vi.stubGlobal("fetch", fetch);

            await expect(new ArtistPageClient().read(ID)).rejects.toThrow(
                "Connection lost"
            );

            expect(fetch).toHaveBeenCalledOnce();
        });
    });
});
