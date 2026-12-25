import { CARD_SIZE } from "./share-card";

type ShareMeta = {
    description: string;
    imageUrl: string;
    title: string;
    url: string;
};

/** The web app marks the tags that describe a page, so each shared page can replace them. */
const SHARE_TAGS_PATTERN = /<!-- share -->[\s\S]*?<!-- \/share -->/;

/** The web app's page with tags that describe one artist to link previews. */
const buildSharePage = (shell: string, meta: ShareMeta): string => {
    if (!SHARE_TAGS_PATTERN.test(shell)) {
        throw new Error("The web app's page has no share tags to replace.");
    }

    const description = escapeHtml(meta.description);
    const imageUrl = escapeHtml(meta.imageUrl);
    const title = escapeHtml(meta.title);
    const url = escapeHtml(meta.url);
    const tags = [
        `<title>${title}</title>`,
        `<meta name="description" content="${description}" />`,
        `<meta property="og:type" content="website" />`,
        `<meta property="og:site_name" content="arthistory" />`,
        `<meta property="og:title" content="${title}" />`,
        `<meta property="og:description" content="${description}" />`,
        `<meta property="og:url" content="${url}" />`,
        `<meta property="og:image" content="${imageUrl}" />`,
        `<meta property="og:image:width" content="${CARD_SIZE.width}" />`,
        `<meta property="og:image:height" content="${CARD_SIZE.height}" />`,
        `<meta name="twitter:card" content="summary_large_image" />`,
    ].join("\n        ");

    // A function, so `$` in artist names isn't read as a replacement pattern.
    return shell.replace(SHARE_TAGS_PATTERN, () => tags);
};

const escapeHtml = (value: string) =>
    value
        .replaceAll("&", "&amp;")
        .replaceAll('"', "&quot;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");

export { buildSharePage };
export type { ShareMeta };
