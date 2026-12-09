import { openDB } from "idb";

import { UserPreferences } from "@/types";

const DB_NAME = "userPreferencesDB";
const STORE_NAME = "userPreferences";

const dbPromise = openDB(DB_NAME, 2, {
  upgrade(db, oldVersion, _newVersion, transaction) {
    const store = db.objectStoreNames.contains(STORE_NAME)
      ? transaction.objectStore(STORE_NAME)
      : db.createObjectStore(STORE_NAME, { keyPath: "id" });

    if (oldVersion < 2 && !store.indexNames.contains("updatedAt")) {
      store.createIndex("updatedAt", "updatedAt", { unique: false });
    }
  },
});

export async function saveUserPreferencesToDB(
  preferences: UserPreferences,
): Promise<void> {
  const db = await dbPromise;
  await db.put(STORE_NAME, preferences);
}

export async function getLatestUserPreferencesFromDB(): Promise<
  UserPreferences | undefined
> {
  const db = await dbPromise;
  const tx = db.transaction(STORE_NAME, "readonly");
  const index = tx.objectStore(STORE_NAME).index("updatedAt");
  const cursor = await index.openCursor(null, "prev");
  return cursor?.value as UserPreferences | undefined;
}

export async function clearUserPreferencesDB(): Promise<void> {
  const db = await dbPromise;
  await db.clear(STORE_NAME);
}
