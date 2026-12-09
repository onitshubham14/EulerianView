import {
  generateUserContentPreferences,
  generateUserDesignPreferences,
} from "@/lib/agents/userPersonalizer";
import { getSettings } from "@/lib/settings";
import {
  getLatestUserPreferencesFromDB,
  saveUserPreferencesToDB,
} from "@/lib/storage/userDB";
import { fetchBrowsingHistory } from "@/lib/utils/history";
import { generateShortUUID } from "@/lib/utils/uuid";
import { UserPreferences } from "@/types";

const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const ONE_MONTH_MS = 30 * 24 * 60 * 60 * 1000;

export async function storeUserPreferences(
  forceRefresh = false,
): Promise<UserPreferences | null> {
  const now = Date.now();
  const saved = await getLatestUserPreferencesFromDB();

  if (
    !forceRefresh &&
    saved &&
    saved.updatedAt > now - ONE_WEEK_MS &&
    saved.preferredContent
  ) {
    return saved;
  }

  const settings = await getSettings();
  if (!settings.googleApiKey && !settings.preferLocalChromeAI) {
    return saved ?? null;
  }

  const historyItems = await fetchBrowsingHistory(now - ONE_MONTH_MS, now);
  const preferredContent = await generateUserContentPreferences(historyItems);
  const preferredDesign = await generateUserDesignPreferences(preferredContent);

  const prefs: UserPreferences = {
    id: generateShortUUID(),
    preferredContent,
    preferredDesign,
    updatedAt: now,
  };

  await saveUserPreferencesToDB(prefs);
  return prefs;
}
