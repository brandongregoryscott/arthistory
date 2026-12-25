import { loadPocketBaseConfig } from "../config";
import { PocketBaseClient } from "../storage/pocket-base-client";
import { ArtistSnapshotStore } from "./artist-snapshot-store";
import { SongSnapshotStore } from "./song-snapshot-store";

const client = new PocketBaseClient(loadPocketBaseConfig());

const artistSnapshotStore = new ArtistSnapshotStore({ client });

const songSnapshotStore = new SongSnapshotStore({ client });

export { artistSnapshotStore, ArtistSnapshotStore, songSnapshotStore };
