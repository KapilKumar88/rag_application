import { SourceMarkerValidatorService } from './source-marker-validator.service';

import type { Citation } from '../../../types/rag.types';

const citations: Citation[] = [
  {
    sourceId: 'S1',
    documentId: '11111111-1111-4111-8111-111111111111',
    chunkId: '22222222-2222-4222-8222-222222222222',
    fileName: 'handbook.pdf',
  },
];

describe('SourceMarkerValidatorService', () => {
  const service = new SourceMarkerValidatorService();

  it('accepts answers whose factual sentences cite allowed source ids', () => {
    const result = service.validate({
      answer: 'The handbook covers onboarding. [S1]',
      citations,
    });

    expect(result.valid).toBe(true);
    expect(result.referencedSourceIds).toEqual(['S1']);
  });

  it('rejects answers with missing and unknown source markers', () => {
    const result = service.validate({
      answer: 'The handbook covers onboarding. It also covers payroll. [S2]',
      citations,
    });

    expect(result.valid).toBe(false);
    expect(result.invalidSourceIds).toEqual(['S2']);
    expect(result.uncitedSentenceCount).toBe(1);
    expect(result.reasons).toEqual([
      'answer references unknown source markers',
      'answer has factual sentences without source markers',
    ]);
  });

  it('does not require markers for insufficient-context answers', () => {
    const result = service.validate({
      answer:
        'The selected documents do not contain enough information to answer that question.',
      citations,
    });

    expect(result.valid).toBe(true);
  });
});
