import { generateText } from "ai";

import { getGeminiChatModel } from "@/lib/agents/googleAI";
import { getSettings } from "@/lib/settings";
import { ChromeLanguageModelFactory } from "@/types/global";

function getChromePromptFactory(): ChromeLanguageModelFactory | undefined {
  if (typeof globalThis.LanguageModel !== "undefined") {
    return globalThis.LanguageModel;
  }
  if (typeof globalThis.ai !== "undefined" && globalThis.ai?.languageModel) {
    return globalThis.ai.languageModel;
  }
  return undefined;
}

export async function isChromeAIAvailable(): Promise<boolean> {
  const factory = getChromePromptFactory();
  if (!factory) return false;
  try {
    if (typeof factory.availability === "function") {
      const status = await factory.availability();
      return status === "available" || status === "readily";
    }
    if (typeof factory.capabilities === "function") {
      const caps = await factory.capabilities();
      return caps.available === "readily" || caps.available === "available";
    }
    return true;
  } catch {
    return false;
  }
}

export interface PromptWithLocalFallbackOptions {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxInputChars?: number;
}

/**
 * Attempts Chrome Built-in AI (Gemini Nano) first when enabled and available,
 * and gracefully falls back to Cloud Gemini via `@ai-sdk/google`.
 */
export async function promptWithLocalFallback(
  options: PromptWithLocalFallbackOptions,
): Promise<{ text: string; provider: "chrome-ai" | "gemini-cloud" }> {
  const settings = await getSettings();
  const maxChars = options.maxInputChars ?? 12000;
  const trimmedUserPrompt =
    options.userPrompt.length > maxChars
      ? options.userPrompt.slice(0, maxChars)
      : options.userPrompt;

  if (settings.preferLocalChromeAI) {
    const factory = getChromePromptFactory();
    if (factory && (await isChromeAIAvailable())) {
      let session: Awaited<ReturnType<ChromeLanguageModelFactory["create"]>> | null =
        null;
      try {
        session = await factory.create({
          systemPrompt: options.systemPrompt,
          initialPrompts: [{ role: "system", content: options.systemPrompt }],
          temperature: options.temperature ?? 0.3,
        });
        const text = await session.prompt(trimmedUserPrompt);
        return { text, provider: "chrome-ai" };
      } catch (err) {
        console.debug(
          "Chrome Built-in AI unavailable or failed; falling back to Gemini API:",
          err,
        );
      } finally {
        try {
          await session?.destroy();
        } catch {
          // ignore cleanup failure
        }
      }
    }
  }

  const model = await getGeminiChatModel();
  const { text } = await generateText({
    model,
    system: options.systemPrompt,
    prompt: trimmedUserPrompt,
    temperature: options.temperature ?? 0.3,
  });

  return { text, provider: "gemini-cloud" };
}
