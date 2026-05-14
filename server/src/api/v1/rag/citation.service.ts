import { Injectable } from '@nestjs/common';

import type { Citation, RerankedChunk } from '../../../types/rag.types';

@Injectable()
export class CitationService {
  createCitations(chunks: RerankedChunk[]): Citation[] {
    const citations = new Map<string, Citation>();

    for (const [index, chunk] of chunks.entries()) {
      const key = `${chunk.documentId}:${chunk.chunkId}`;

      if (citations.has(key)) {
        continue;
      }

      citations.set(key, {
        sourceId: `S${index + 1}`,
        documentId: chunk.documentId,
        chunkId: chunk.chunkId,
        fileName: chunk.metadata.fileName,
        pageNumber: chunk.metadata.pageNumber,
        sectionTitle: chunk.metadata.sectionTitle,
        quote: this.createQuote(chunk.text),
      });
    }

    return Array.from(citations.values());
  }

  private createQuote(text: string): string {
    return text.replaceAll(/\s+/g, ' ').trim().slice(0, 240);
  }
}
