import { RuntimeMessage } from "@/types";

function extractHeaders(): string[] {
  const elements = document.querySelectorAll("h1, h2, h3, h4");
  const headers: string[] = [];
  elements.forEach((el) => {
    const text = (el as HTMLElement).innerText?.trim();
    if (text && text.length > 1 && text.length < 240) {
      headers.push(text);
    }
  });
  return headers.slice(0, 40);
}

function extractDescription(): string | undefined {
  const meta = document.querySelector(
    'meta[name="description"], meta[property="og:description"]',
  );
  const content = meta?.getAttribute("content")?.trim();
  return content || undefined;
}

function extractBodyText(): string {
  const article = document.querySelector("article, main");
  const source = (article as HTMLElement | null) ?? document.body;
  return (source?.innerText ?? "").replace(/\s+\n/g, "\n").trim();
}

function buildPagePayload(force = false): RuntimeMessage {
  return {
    type: "TAB_CONTENT",
    timestamp: new Date().toISOString(),
    force,
    details: {
      title: document.title,
      url: window.location.href,
      headers: extractHeaders(),
      content: extractBodyText(),
      description: extractDescription(),
    },
  };
}

chrome.runtime.onMessage.addListener((message: RuntimeMessage) => {
  if (message.type === "TAB_CHANGE") {
    const payload = buildPagePayload(false);
    chrome.runtime.sendMessage(payload).catch(() => {});
  } else if (message.type === "INDEX_TAB_NOW") {
    const payload = buildPagePayload(true);
    chrome.runtime.sendMessage(payload).catch(() => {});
  }
});

export {};
