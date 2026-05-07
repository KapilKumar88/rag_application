import { Injectable } from '@nestjs/common';

import { RagRepository, type RagLogInput } from './rag.repository';

@Injectable()
export class RagLoggerService {
  constructor(private readonly ragRepository: RagRepository) {}

  logRequest(input: RagLogInput): Promise<void> {
    return this.ragRepository.createEvaluationLog(input);
  }
}
