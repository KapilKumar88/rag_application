import { ConfidenceService } from './confidence.service';

import type {
  Citation,
  ConfidenceInput,
  RerankedChunk,
} from '../../../types/rag.types';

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

function createInput(overrides: Partial<ConfidenceInput> = {}): ConfidenceInput {
  const citations: Citation[] = [
    {
      sourceId: 'S1',
      documentId,
      chunkId: 'chunk-1',
      fileName: 'handbook.pdf',
    },
  ];

  return {
    queryIntent: 'semantic_question',
    chunks: [createChunk('chunk-1'), createChunk('chunk-2'), createChunk('chunk-3')],
    citations,
    answer: 'The handbook covers onboarding. [S1]',
    ...overrides,
  };
}

describe('ConfidenceService', () => {
  it('downgrades confidence when source marker validation fails', () => {
    const service = new ConfidenceService();

    const result = service.calculate(
      createInput({
        sourceMarkerValidation: {
          valid: false,
          referencedSourceIds: [],
          invalidSourceIds: [],
          uncitedSentenceCount: 1,
          reasons: ['answer has no source markers'],
        },
      }),
    );

    expect(result.level).toBe('low');
    expect(result.score).toBe(35);
    expect(result.reasons).toContain('answer has no source markers');
  });
});
