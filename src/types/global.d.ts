export interface ChromeLanguageModelSession {
  maxTokens?: number;
  inputQuota?: number;
  countPromptTokens?: (input: string) => Promise<number>;
  measureInputUsage?: (input: string) => Promise<number>;
  prompt: (prompt: string) => Promise<string>;
  clone: () => Promise<ChromeLanguageModelSession>;
  destroy: () => void | Promise<void>;
}

export interface ChromeLanguageModelFactory {
  availability?: () => Promise<string>;
  capabilities?: () => Promise<{ available: string }>;
  create: (options?: {
    systemPrompt?: string;
    initialPrompts?: Array<{ role: string; content: string }>;
    temperature?: number;
    topK?: number;
  }) => Promise<ChromeLanguageModelSession>;
}

declare global {
  // Chrome 138+ Prompt API
  // eslint-disable-next-line no-var
  var LanguageModel: ChromeLanguageModelFactory | undefined;
  // Chrome 131-137 Prompt API
  // eslint-disable-next-line no-var
  var ai:
    | {
        languageModel?: ChromeLanguageModelFactory;
      }
    | undefined;
}

export {};
