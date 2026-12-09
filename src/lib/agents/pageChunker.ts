import { promptWithLocalFallback } from "@/lib/agents/localAI";
import { splitTextRecursively } from "@/lib/utils/textSplitter";
import { PageItem } from "@/types";

const CHUNK_SUMMARY_SYSTEM = `
You summarize webpage excerpts into crisp 1-2 sentence retrieval passages preserving key entities, terminology, and facts.
`.trim();

export interface PageChunkDoc {
  id: string;
  url: string;
  title: string;
  content: string;
  chunkIndex: number;
}

export async function chunkPage(page: PageItem): Promise<PageChunkDoc[]> {
  const rawChunks = splitTextRecursively(page.content.slice(0, 30000), 2400, 350);
  // Bound chunk count per page to control latency and embedding quota
  const bounded = rawChunks.slice(0, 12);
  const docs: PageChunkDoc[] = [];

  for (const chunk of bounded) {
    let summaryText = chunk.content;
    try {
      const { text } = await promptWithLocalFallback({
        systemPrompt: CHUNK_SUMMARY_SYSTEM,
        userPrompt: `Page Title: ${page.title}\nExcerpt:\n${chunk.content}`,
        temperature: 0.2,
        maxInputChars: 3500,
      });
      if (text.trim().length > 20) {
        summaryText = text.trim();
      }
    } catch {
      // Keep raw chunk text if summarization fails
      summaryText = chunk.content.slice(0, 600);
    }

    docs.push({
      id: `${page.url}#chunk-${chunk.index}`,
      url: page.url,
      title: page.title,
      content: summaryText,
      chunkIndex: chunk.index,
    });
  }

  return docs;
}
