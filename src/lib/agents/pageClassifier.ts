import pRetry from "p-retry";

import { promptWithLocalFallback } from "@/lib/agents/localAI";
import { PageItem, UserPreferences } from "@/types";

export async function classifyShouldReadPage(
  userPreferences: UserPreferences | null | undefined,
  page: PageItem,
): Promise<boolean> {
  // Always skip pages with minimal textual substance
  if (!page.content || page.content.trim().length < 250) {
    return false;
  }

  const systemPrompt = `
You are an expert content relevance filter for a personal knowledge graph.
Decide whether this webpage contains substantive, informative, or useful knowledge worth indexing (articles, docs, tutorials, research, wikis, blogs, tools, discussions) rather than ephemeral utility/login/checkout/empty pages.
${userPreferences?.preferredContent ? `User interests (non-exclusive): ${userPreferences.preferredContent}` : ""}
Respond with ONLY a decimal score between 0.0 and 1.0 (e.g., 0.85).
`.trim();

  const preview = [
    `URL: ${page.url}`,
    `Title: ${page.title}`,
    page.description ? `Description: ${page.description}` : "",
    page.headers.length > 0 ? `Headings: ${page.headers.slice(0, 20).join(" | ")}` : "",
    `Excerpt: ${page.content.slice(0, 1200)}`,
  ]
    .filter(Boolean)
    .join("\n");

  const { text } = await pRetry(
    () =>
      promptWithLocalFallback({
        systemPrompt,
        userPrompt: preview,
        temperature: 0.2,
        maxInputChars: 4000,
      }),
    { retries: 2 },
  );

  const match = text.match(/\b(?:0(?:\.\d+)?|1(?:\.0+)?)\b/);
  return match ? parseFloat(match[0]) >= 0.45 : true;
}
