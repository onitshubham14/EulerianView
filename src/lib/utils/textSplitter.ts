export interface TextChunk {
  content: string;
  index: number;
}

export function splitTextRecursively(
  text: string,
  chunkSize = 2400,
  chunkOverlap = 350,
): TextChunk[] {
  const cleaned = text.replace(/\n{3,}/g, "\n\n").trim();
  if (!cleaned) return [];
  if (cleaned.length <= chunkSize) {
    return [{ content: cleaned, index: 0 }];
  }

  const separators = ["\n\n", "\n", ". ", " ", ""];
  const rawChunks: string[] = [];

  const splitRec = (input: string, sepIdx: number): string[] => {
    if (input.length <= chunkSize || sepIdx >= separators.length) {
      return [input];
    }
    const sep = separators[sepIdx];
    const parts = sep === "" ? Array.from(input) : input.split(sep);
    const merged: string[] = [];
    let current = "";

    for (const part of parts) {
      const candidate = current ? `${current}${sep}${part}` : part;
      if (candidate.length <= chunkSize) {
        current = candidate;
      } else {
        if (current) merged.push(current);
        if (part.length > chunkSize) {
          merged.push(...splitRec(part, sepIdx + 1));
          current = "";
        } else {
          current = part;
        }
      }
    }
    if (current) merged.push(current);
    return merged;
  };

  const baseParts = splitRec(cleaned, 0);
  for (let i = 0; i < baseParts.length; i++) {
    let chunk = baseParts[i].trim();
    if (!chunk) continue;
    if (i > 0 && chunkOverlap > 0 && rawChunks.length > 0) {
      const prev = rawChunks[rawChunks.length - 1];
      const tail = prev.slice(Math.max(0, prev.length - chunkOverlap)).trim();
      if (tail && chunk.length + tail.length + 1 <= chunkSize + chunkOverlap) {
        chunk = `${tail} ${chunk}`;
      }
    }
    rawChunks.push(chunk);
  }

  return rawChunks.map((content, index) => ({ content, index }));
}
