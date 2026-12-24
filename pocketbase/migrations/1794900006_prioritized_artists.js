migrate(
    (app) => {
        const artists = app.findCollectionByNameOrId("artists");

        // Set when a visitor asks for an artist, and cleared by their next successful sync.
        artists.fields.add(new BoolField({ name: "prioritized" }));
        artists.removeIndex("artists_due");
        artists.addIndex(
            "artists_due",
            false,
            "syncEnabled, prioritized DESC, nextAttemptAt, id",
            ""
        );
        app.save(artists);
    },
    (app) => {
        const artists = app.findCollectionByNameOrId("artists");

        artists.removeIndex("artists_due");
        artists.addIndex(
            "artists_due",
            false,
            "syncEnabled, nextAttemptAt",
            ""
        );
        artists.fields.removeByName("prioritized");
        app.save(artists);
    }
);
