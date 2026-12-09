import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { embed, embedMany } from "ai";

import { getSettings } from "@/lib/settings";

export const EMBEDDING_DIMENSIONS = 768;

async function createProvider() {
  const settings = await getSettings();
  if (!settings.googleApiKey) {
    throw new Error(
      "Google Gemini API key is not configured. Open EulerianView Options to set your API key.",
    );
  }
  const google = createGoogleGenerativeAI({
    apiKey: settings.googleApiKey,
  });
  return { google, settings };
}

export async function getGeminiChatModel() {
  const { google, settings } = await createProvider();
  return google(settings.chatModel || "gemini-3.5-flash-lite");
}

export async function getGeminiEmbeddingModel() {
  const { google, settings } = await createProvider();
  return google.textEmbeddingModel(
    settings.embeddingModel || "gemini-embedding-001",
    {
      outputDimensionality: EMBEDDING_DIMENSIONS,
    },
  );
}

export async function embedSingleText(value: string): Promise<number[]> {
  const model = await getGeminiEmbeddingModel();
  const { embedding } = await embed({
    model,
    value,
  });
  return embedding;
}

export async function embedBatchTexts(values: string[]): Promise<number[][]> {
  if (values.length === 0) return [];
  const model = await getGeminiEmbeddingModel();
  const { embeddings } = await embedMany({
    model,
    values,
  });
  return embeddings;
}
