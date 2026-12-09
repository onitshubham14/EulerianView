import { generateObject } from "ai";
import { z } from "zod";

import { getGeminiChatModel } from "@/lib/agents/googleAI";
import { promptWithLocalFallback } from "@/lib/agents/localAI";
import { PreferredDesign } from "@/types";

const CONTENT_PREF_SYSTEM = `
You are an expert content analyst.
Given a list of recently visited webpage titles, produce a concise JSON object mapping high-level interest topics to relevance weights between 0.0 and 1.0, sorted descending.
Return ONLY valid JSON. Example:
{"Software Engineering": 0.4, "AI & Machine Learning": 0.35, "Web Development": 0.25}
`.trim();

export async function generateUserContentPreferences(
  historyItems: chrome.history.HistoryItem[],
): Promise<string> {
  const titles = historyItems
    .map((item) => item.title?.trim())
    .filter((t): t is string => Boolean(t && t.length > 2))
    .slice(0, 250);

  if (titles.length === 0) {
    return JSON.stringify({ General: 1.0 });
  }

  const { text } = await promptWithLocalFallback({
    systemPrompt: CONTENT_PREF_SYSTEM,
    userPrompt: `Here are my visited page titles from the past 30 days:\n${JSON.stringify(titles)}`,
    temperature: 0.2,
    maxInputChars: 8000,
  });

  // Normalize JSON if wrapped in markdown fences
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  return jsonMatch ? jsonMatch[0] : text.trim();
}

export async function generateUserDesignPreferences(
  contentPreferences: string,
): Promise<PreferredDesign> {
  try {
    const model = await getGeminiChatModel();
    const { object } = await generateObject({
      model,
      maxRetries: 2,
      system:
        "Choose the UI theme (light or dark) and a brief persona label based on user interests.",
      prompt: `My interests: ${contentPreferences}`,
      schema: z.object({
        userPersona: z.string().max(40),
        recommendedTheme: z.enum(["light", "dark"]),
      }),
      temperature: 0.4,
    });

    return object.recommendedTheme === "light"
      ? PreferredDesign.Light
      : PreferredDesign.Dark;
  } catch {
    return PreferredDesign.Dark;
  }
}
