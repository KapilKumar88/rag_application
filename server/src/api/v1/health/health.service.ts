import { Inject, Injectable } from '@nestjs/common';

import { DocumentIngestionQueueService } from '../documents/document-ingestion/document-ingestion-queue.service';
import { DatabaseService } from '../../../services/database/database.service';
import { EmbeddingService } from '../../../services/llm/embedding.service';
import {
  CHAT_LLM_PROVIDER,
  type ChatLlmProvider,
} from '../../../services/llm/providers/chat-llm-provider';
import { VectorStoreService } from '../../../services/vector/vector-store.service';

export type HealthCheckName =
  | 'database'
  | 'qdrant'
  | 'redis'
  | 'llm'
  | 'embedding';
export type HealthStatus = 'ok' | 'degraded';

export type HealthCheckResult = {
  name: HealthCheckName;
  status: HealthStatus;
  latencyMs: number;
  message?: string;
};

export type HealthResponse = {
  status: HealthStatus;
  checkedAt: string;
  checks: HealthCheckResult[];
};

@Injectable()
export class HealthService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly documentIngestionQueueService: DocumentIngestionQueueService,
    private readonly embeddingService: EmbeddingService,
    @Inject(CHAT_LLM_PROVIDER)
    private readonly chatLlmProvider: ChatLlmProvider,
    private readonly vectorStoreService: VectorStoreService,
  ) {}

  async check(): Promise<HealthResponse> {
    const checks = await Promise.all([
      this.runCheck('database', () => this.databaseService.healthCheck()),
      this.runCheck('qdrant', () => this.vectorStoreService.healthCheck()),
      this.runCheck('redis', () =>
        this.documentIngestionQueueService.healthCheck(),
      ),
      this.runCheck('llm', async () => this.checkLlmConfiguration()),
      this.runCheck('embedding', async () =>
        this.checkEmbeddingConfiguration(),
      ),
    ]);

    return {
      status: checks.every((check) => check.status === 'ok')
        ? 'ok'
        : 'degraded',
      checkedAt: new Date().toISOString(),
      checks,
    };
  }

  private async runCheck(
    name: HealthCheckName,
    check: () => Promise<string | undefined | void>,
  ): Promise<HealthCheckResult> {
    const startedAt = Date.now();

    try {
      const message = await check();

      return {
        name,
        status: 'ok',
        latencyMs: Date.now() - startedAt,
        message: typeof message === 'string' ? message : undefined,
      };
    } catch (error) {
      return {
        name,
        status: 'degraded',
        latencyMs: Date.now() - startedAt,
        message: this.getErrorMessage(error),
      };
    }
  }

  private getErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Health check failed';
  }

  private checkLlmConfiguration(): void {
    if (!this.chatLlmProvider.isConfigured()) {
      throw new Error(
        `LLM provider "${this.chatLlmProvider.name}" is not configured`,
      );
    }
  }

  private checkEmbeddingConfiguration(): void {
    if (!this.embeddingService.isConfigured()) {
      throw new Error('Embedding provider is not configured');
    }
  }
}
