import { Module } from '@nestjs/common';

import { DocumentsModule } from '../documents/documents.module';
import { LlmModule } from '../../../services/llm/llm.module';
import { VectorModule } from '../../../services/vector/vector.module';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

@Module({
  imports: [DocumentsModule, LlmModule, VectorModule],
  controllers: [HealthController],
  providers: [HealthService],
})
export class HealthModule {}
