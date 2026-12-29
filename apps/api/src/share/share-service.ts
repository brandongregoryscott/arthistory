import type { ArtistSnapshot, Artist } from "@repo/common";
import {
    getArtistName,
    getArtistPalette,
    getCurve,
    getStories,
    SpotifyUtils,
    toHistoryPoints,
} from "@repo/common";
import { isString } from "lodash-es";
import type { ShareMeta } from "./build-share-page";
import type { ShareCard } from "./share-card";
import { buildSharePage } from "./build-share-page";
import { renderShareCard } from "./share-card";

type ShareServiceOptions = {
    findArtistBySlug: (slug: string) => Artist | undefined;
    listArtists: (ids: string[]) => Record<string, Artist>;
    listSnapshots: (id: string) => Promise<ArtistSnapshot[]>;
    readShell: (onError: (error: unknown) => void) => Promise<string>;
    renderCard?: (card: ShareCard) => Promise<Uint8Array>;
    webUrl: string;
};

type SharedArtist = {
    card: ShareCard;
    expiresAt: number;
    image: Promise<Uint8Array> | undefined;
    meta: ShareMeta;
};

/** Histories change weekly, and link previews arrive in bursts, so a while is plenty fresh. */
const CACHE_MS = 15 * 60 * 1000;

/** Bounds memory, since every tracked artist has a page anyone can ask for. */
const MAX_CACHED_ARTISTS = 500;

/** What link previews show for an artist: page tags and a card image in their colors. */
class ShareService {
    readonly #artists = new Map<string, Promise<SharedArtist>>();

    readonly #options: ShareServiceOptions;

    constructor(options: ShareServiceOptions) {
        this.#options = options;
    }

    async getImage(id: string): Promise<Uint8Array | undefined> {
        const artist = await this.#getArtist(id);

        if (artist === undefined) {
            return undefined;
        }

        const { renderCard = renderShareCard } = this.#options;

        artist.image ??= renderCard(artist.card).catch((error: unknown) => {
            artist.image = undefined;

            throw error;
        });

        return artist.image;
    }

    /** The web app's page, described for the artist when they're tracked. Their history failing to load never hides the page. */
    async getPage(
        idOrSlug: unknown,
        onError: (error: unknown) => void
    ): Promise<string> {
        const id = this.#findId(idOrSlug);
        const [shell, artist] = await Promise.all([
            this.#options.readShell(onError),
            // Anything else is the web app's to explain, with its own not found page.
            id === undefined
                ? undefined
                : this.#getArtist(id).catch((error: unknown) => {
                      onError(error);

                      return undefined;
                  }),
        ]);

        return artist === undefined
            ? shell
            : buildSharePage(shell, artist.meta);
    }

    #findId(idOrSlug: unknown): string | undefined {
        if (SpotifyUtils.isId(idOrSlug)) {
            return idOrSlug;
        }

        return isString(idOrSlug)
            ? this.#options.findArtistBySlug(idOrSlug)?.id
            : undefined;
    }

    async #getArtist(id: string): Promise<SharedArtist | undefined> {
        const cached = this.#artists.get(id);

        if (cached !== undefined) {
            const artist = await cached;

            if (Date.now() < artist.expiresAt) {
                return artist;
            }
        }

        const artist = this.#options.listArtists([id])[id];

        // Never cached: they may be tracked any moment, and made-up IDs would push out real artists.
        if (artist === undefined) {
            return undefined;
        }

        const loading = this.#loadArtist(artist);

        this.#artists.delete(id);
        this.#artists.set(id, loading);

        // Maps keep insertion order, so the first key is the oldest.
        if (this.#artists.size > MAX_CACHED_ARTISTS) {
            const [oldest] = this.#artists.keys();

            this.#artists.delete(oldest ?? id);
        }

        try {
            return await loading;
        } catch (error) {
            this.#artists.delete(id);

            throw error;
        }
    }

    async #loadArtist(artist: Artist): Promise<SharedArtist> {
        const { listSnapshots, webUrl } = this.#options;
        // Not always the ID asked for, since merged artists list as the one they're now part of.
        const { id } = artist;
        const name = getArtistName(artist);
        const points = toHistoryPoints(await listSnapshots(id));
        const latest = points.at(-1);
        const [story] = getStories(points);
        const headline = story?.headline ?? "Follower history";
        const url = new URL(`/artists/${artist.slug ?? id}`, webUrl);
        const imageUrl = new URL(`/artists/${id}/preview.png`, webUrl);

        // Previews are cached by image URL, so a new reading needs a new one.
        if (latest !== undefined) {
            imageUrl.searchParams.set("v", String(latest.time));
        }

        return {
            card: {
                curve: getCurve(points),
                headline,
                name,
                palette: getArtistPalette(id),
            },
            expiresAt: Date.now() + CACHE_MS,
            image: undefined,
            meta: {
                description:
                    story === undefined
                        ? `${name}'s Spotify follower history.`
                        : `${story.headline}. ${story.detail}`,
                imageUrl: imageUrl.href,
                title: `${name} · arthistory`,
                url: url.href,
            },
        };
    }
}

export { ShareService };
