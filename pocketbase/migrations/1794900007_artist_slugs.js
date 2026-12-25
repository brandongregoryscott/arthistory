migrate(
    (app) => {
        const { createSlug } = require(__hooks + "/artist-slug.js");
        const artists = app.findCollectionByNameOrId("artists");

        // Empty until the artist has a name. Always empty for names that are only symbols.
        artists.fields.add(
            new TextField({
                name: "slug",
                max: 100,
                pattern: "^[\\p{L}\\p{M}\\p{N}]+(-[\\p{L}\\p{M}\\p{N}]+)*$",
            })
        );
        artists.addIndex("artists_slug", true, "slug", "slug != ''");
        app.save(artists);

        const rows = arrayOf(new DynamicModel({ displayName: "", id: "" }));

        // When artists share a name, the most followed one gets the slug without a number.
        app.db()
            .newQuery(
                `SELECT artists.id, artists.displayName
                FROM artists
                LEFT JOIN artist_stories ON artist_stories.artist = artists.id
                WHERE artists.displayName != ''
                ORDER BY COALESCE(artist_stories.followers, 0) DESC, artists.syncEnabled DESC, artists.created, artists.id`
            )
            .all(rows);

        const used = new Set();

        // Written directly, since saving tens of thousands of records would validate and re-stamp each one.
        for (const row of rows) {
            const slug = createSlug(row.displayName, (value) =>
                used.has(value)
            );

            if (slug === "") {
                continue;
            }

            used.add(slug);
            app.db()
                .newQuery("UPDATE artists SET slug = {:slug} WHERE id = {:id}")
                .bind({ id: row.id, slug })
                .execute();
        }
    },
    (app) => {
        const artists = app.findCollectionByNameOrId("artists");

        artists.removeIndex("artists_slug");
        artists.fields.removeByName("slug");
        app.save(artists);
    }
);
