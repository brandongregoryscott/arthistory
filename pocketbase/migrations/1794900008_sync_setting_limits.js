migrate(
    (app) => {
        const settings = app.findCollectionByNameOrId("sync_settings");

        settings.fields.getByName("maxArtistsPerTick").max = null;

        const interval = settings.fields.getByName("requestIntervalSeconds");

        // Zero and negative values would make the sync job send requests without a pause.
        interval.min = 1;
        interval.max = null;
        app.save(settings);
    },
    (app) => {
        const settings = app.findCollectionByNameOrId("sync_settings");

        settings.fields.getByName("maxArtistsPerTick").max = 100;

        const interval = settings.fields.getByName("requestIntervalSeconds");

        interval.min = 5;
        interval.max = 86400;
        app.save(settings);
    }
);
