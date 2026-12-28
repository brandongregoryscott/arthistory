migrate(
    (app) => {
        const artists = app.findCollectionByNameOrId("artists");

        // The Spotify ID of the artist this one was merged into, who may not be stored. Empty when they weren't.
        artists.fields.add(
            new TextField({
                name: "mergedIntoId",
                pattern: "^[A-Za-z0-9]{22}$",
            })
        );
        app.save(artists);
    },
    (app) => {
        const artists = app.findCollectionByNameOrId("artists");

        artists.fields.removeByName("mergedIntoId");
        app.save(artists);
    }
);
