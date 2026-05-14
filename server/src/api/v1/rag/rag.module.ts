import { Module } from '@nestjs/common';

import { LlmModule } from '../../../services/llm/llm.module';
import { VectorModule } from '../../../services/vector/vector.module';
import { AnswerGeneratorService } from './answer-generator.service';
import { CitationService } from './citation.service';
import { ConfidenceService } from './confidence.service';
import { DenseRetrieverService } from './dense-retriever.service';
import { HybridRetrieverService } from './hybrid-retriever.service';
import { ParentChildRetrieverService } from './parent-child-retriever.service';
import { QueryExpansionService } from './query-expansion.service';
import { QueryUnderstandingService } from './query-understanding.service';
import { RagController } from './rag.controller';
import { RagFeedbackService } from './rag-feedback.service';
import { RagLoggerService } from './rag-logger.service';
import { RagPipelineRouterService } from './rag-pipeline/rag-pipeline-router.service';
import { RagRepository } from './rag.repository';
import { RagService } from './rag.service';
import { RerankerService } from './reranker.service';
import { SourceMarkerValidatorService } from './source-marker-validator.service';
import { SparseRetrieverService } from './sparse-retriever.service';

@Module({
  imports: [LlmModule, VectorModule],
  controllers: [RagController],
  providers: [
    AnswerGeneratorService,
    CitationService,
    ConfidenceService,
    DenseRetrieverService,
    HybridRetrieverService,
    ParentChildRetrieverService,
    QueryExpansionService,
    QueryUnderstandingService,
    RagFeedbackService,
    RagLoggerService,
    RagPipelineRouterService,
    RagRepository,
    RagService,
    RerankerService,
    SourceMarkerValidatorService,
    SparseRetrieverService,
  ],
  exports: [RagPipelineRouterService, RagService],
})
export class RagModule {}
