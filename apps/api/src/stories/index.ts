import { loadPocketBaseConfig } from "../config";
import { artistSnapshotStore } from "../snapshots";
import { PocketBaseClient } from "../storage/pocket-base-client";
import { HomeService } from "./home-service";
import { StoryJob } from "./story-job";
import { StoryStore } from "./story-store";

const storyStore = new StoryStore({
    client: new PocketBaseClient(loadPocketBaseConfig()),
});

const homeService = new HomeService({ storyStore });

const storyJob = new StoryJob({
    snapshotStore: artistSnapshotStore,
    storyStore,
});

export { homeService, storyJob };
