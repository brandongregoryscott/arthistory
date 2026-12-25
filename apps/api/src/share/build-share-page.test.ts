import { describe, expect, it } from "vitest";
import { buildSharePage } from "./build-share-page";

const SHELL = `<head>
        <!-- share -->
        <title>arthistory</title>
        <!-- /share -->
        <script type="module" src="/assets/index-abc.js"></script>
    </head>`;

const META = {
    description: "207× since January 2020. From 1,166 followers.",
    imageUrl: "https://example.com/artists/1/preview.png?v=1",
    title: "Mon Leiden · arthistory",
    url: "https://example.com/artists/1",
};

describe("buildSharePage", () => {
    it("replaces the marked tags and keeps the rest of the page", () => {
        const page = buildSharePage(SHELL, META);

        expect(page).not.toContain("<!-- share -->");
        expect(page).toContain("<title>Mon Leiden · arthistory</title>");
        expect(page).toContain(
            '<meta property="og:image" content="https://example.com/artists/1/preview.png?v=1" />'
        );
        expect(page).toContain(
            '<meta name="twitter:card" content="summary_large_image" />'
        );
        expect(page).toContain('src="/assets/index-abc.js"');
    });

    it("escapes names that look like markup or replacement patterns", () => {
        const page = buildSharePage(SHELL, {
            ...META,
            title: `<script>"$&" & co</script>`,
        });

        expect(page).toContain(
            "<title>&lt;script&gt;&quot;$&amp;&quot; &amp; co&lt;/script&gt;</title>"
        );
    });

    it("refuses a page without share tags", () => {
        expect(() => buildSharePage("<head></head>", META)).toThrow(
            "no share tags"
        );
    });
});
