import { ExtensionSettings } from "@/types";

const STORAGE_KEY = "browsegraph_settings_v1";

export const DEFAULT_SETTINGS: ExtensionSettings = {
  googleApiKey: import.meta.env.VITE_GOOGLE_GENERATIVE_AI_API_KEY ?? "",
  chatModel: "gemini-3.5-flash-lite",
  embeddingModel: "gemini-embedding-001",
  preferLocalChromeAI: true,
  autoIndex: true,
  excludedDomains: [
    "localhost",
    "127.0.0.1",
    "mail.google.com",
    "accounts.google.com",
    "calendar.google.com",
    "web.whatsapp.com",
  ],
};

const DEPRECATED_CHAT_MODELS = new Set([
  "gemini-2.5-flash",
  "models/gemini-2.5-flash",
  "gemini-1.5-flash",
  "models/gemini-1.5-flash",
]);

export async function getSettings(): Promise<ExtensionSettings> {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEY);
    const saved = result[STORAGE_KEY] as Partial<ExtensionSettings> | undefined;
    const envKey = import.meta.env.VITE_GOOGLE_GENERATIVE_AI_API_KEY ?? "";
    const savedModel = saved?.chatModel?.trim();
    const chatModel =
      !savedModel || DEPRECATED_CHAT_MODELS.has(savedModel)
        ? DEFAULT_SETTINGS.chatModel
        : savedModel;

    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      chatModel,
      googleApiKey: saved?.googleApiKey?.trim() || envKey.trim(),
      excludedDomains: saved?.excludedDomains ?? DEFAULT_SETTINGS.excludedDomains,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(
  partial: Partial<ExtensionSettings>,
): Promise<ExtensionSettings> {
  const current = await getSettings();
  const next: ExtensionSettings = {
    ...current,
    ...partial,
  };
  await chrome.storage.local.set({ [STORAGE_KEY]: next });
  return next;
}

export function isUrlExcluded(
  url: string,
  excludedDomains: string[],
): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return true;
    }
    const hostname = parsed.hostname.toLowerCase();
    return excludedDomains.some((domain) => {
      const clean = domain.trim().toLowerCase();
      if (!clean) return false;
      return hostname === clean || hostname.endsWith(`.${clean}`);
    });
  } catch {
    return true;
  }
}
