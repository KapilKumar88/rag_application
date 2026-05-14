import { CitationService } from './citation.service';

import type { RerankedChunk } from '../../../types/rag.types';

const userId = '11111111-1111-4111-8111-111111111111';
const documentId = '22222222-2222-4222-8222-222222222222';

function createChunk(id: string): RerankedChunk {
  return {
    chunkId: id,
    documentId,
    text: `Content for ${id}`,
    metadata: {
      chunkId: id,
      documentId,
      userId,
      fileName: 'handbook.pdf',
      fileType: '.pdf',
      contentType: 'paragraph',
      createdAt: '2026-05-14T00:00:00.000Z',
    },
    combinedScore: 0.8,
    finalScore: 0.9,
  };
}

describe('CitationService', () => {
  it('assigns source ids that match retrieved context order', () => {
    const service = new CitationService();

    const citations = service.createCitations([
      createChunk('chunk-1'),
      createChunk('chunk-2'),
    ]);

    expect(citations.map((citation) => citation.sourceId)).toEqual([
      'S1',
      'S2',
    ]);
  });
});
