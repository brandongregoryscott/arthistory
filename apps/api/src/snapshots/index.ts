import { loadPocketbaseConfig } from "../config";
import { PocketbaseClient } from "../storage/pocketbase-client";
import { ArtistSnapshotStore } from "./artist-snapshot-store";
import { SongSnapshotStore } from "./song-snapshot-store";

const client = new PocketbaseClient(loadPocketbaseConfig());

const artistSnapshotStore = new ArtistSnapshotStore({ client });

const songSnapshotStore = new SongSnapshotStore({ client });

export { artistSnapshotStore, ArtistSnapshotStore, songSnapshotStore };
