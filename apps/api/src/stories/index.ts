import { loadPocketbaseConfig } from "../config";
import { artistSnapshotStore } from "../snapshots";
import { PocketbaseClient } from "../storage/pocketbase-client";
import { HomeService } from "./home-service";
import { StoryJob } from "./story-job";
import { StoryStore } from "./story-store";

const storyStore = new StoryStore({
    client: new PocketbaseClient(loadPocketbaseConfig()),
});

const homeService = new HomeService({ storyStore });

const storyJob = new StoryJob({
    snapshotStore: artistSnapshotStore,
    storyStore,
});

export { homeService, storyJob };
