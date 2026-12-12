export interface ChunkSection {
  type: string;
  content: string | null | undefined;
}

export const chunkingService = {
  split: (sections: readonly ChunkSection[]): string[] => {
    const chunks: string[] = [];
    for (const section of sections) {
      if (!section.content) continue;

      const words = section.content.trim().split(/\s+/);
      let currentChunk: string[] = [];

      for (const word of words) {
        currentChunk.push(word);

        if (currentChunk.length >= 500) {
          chunks.push(currentChunk.join(" "));
          currentChunk = [];
        }
      }

      if (currentChunk.length > 0) {
        chunks.push(currentChunk.join(" "));
      }
    }
    return chunks;
  },
};
