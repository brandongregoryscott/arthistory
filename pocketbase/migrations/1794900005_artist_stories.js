migrate(
    (app) => {
        app.save(
            new Collection({
                name: "artist_stories",
                type: "base",
                listRule: null,
                viewRule: null,
                createRule: null,
                updateRule: null,
                deleteRule: null,
                fields: [
                    {
                        name: "artist",
                        type: "relation",
                        required: true,
                        collectionId:
                            app.findCollectionByNameOrId("artists").id,
                        maxSelect: 1,
                        // Derived data: it can always be worked out again.
                        cascadeDelete: true,
                    },
                    { name: "stories", type: "json" },
                    { name: "curve", type: "json" },
                    { name: "followers", type: "number", onlyInt: true },
                    { name: "firstCapturedAt", type: "date" },
                    { name: "capturedAt", type: "date" },
                    { name: "computedAt", type: "date", required: true },
                    { name: "rulesVersion", type: "number", onlyInt: true },
                ],
                indexes: [
                    "CREATE UNIQUE INDEX artist_stories_artist ON artist_stories (artist)",
                    "CREATE INDEX artist_stories_followers ON artist_stories (followers)",
                    "CREATE INDEX artist_stories_captured ON artist_stories (capturedAt)",
                ],
            })
        );
    },
    (app) => {
        app.delete(app.findCollectionByNameOrId("artist_stories"));
    }
);
