import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';

import queueConfig from '../../../../config/queue.config';
import { DocumentIngestionService } from './document-ingestion.service';

import type { ConfigType } from '@nestjs/config';
import type { DocumentIngestionJob } from './document-ingestion.service';

@Injectable()
export class DocumentIngestionQueueService implements OnModuleDestroy {
  private readonly logger = new Logger(DocumentIngestionQueueService.name);
  private readonly queue: Queue<DocumentIngestionJob> | null = null;
  private readonly worker: Worker<DocumentIngestionJob> | null = null;
  private readonly connection: IORedis | null = null;

  constructor(
    @Inject(queueConfig.KEY)
    private readonly config: ConfigType<typeof queueConfig>,
    private readonly ingestionService: DocumentIngestionService,
  ) {
    if (!this.config.REDIS_URL) {
      return;
    }

    this.connection = new IORedis(this.config.REDIS_URL, {
      maxRetriesPerRequest: null,
    });

    this.queue = new Queue<DocumentIngestionJob>(
      this.config.DOCUMENT_INGESTION_QUEUE_NAME,
      {
        connection: this.connection,
      },
    );

    this.worker = new Worker<DocumentIngestionJob>(
      this.config.DOCUMENT_INGESTION_QUEUE_NAME,
      async (job) => this.ingestionService.process(job.data),
      {
        connection: this.connection,
        concurrency: 2,
      },
    );

    this.worker.on('failed', (job, error) => {
      this.logger.error(
        `Document ingestion job ${job?.id ?? 'unknown'} failed`,
        error,
      );
    });
  }

  async schedule(job: DocumentIngestionJob): Promise<'queued' | 'inline'> {
    if (!this.queue) {
      this.processInline(job);
      return 'inline';
    }

    try {
      await this.queue.add('ingest-document', job, {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        removeOnComplete: true,
        removeOnFail: 100,
      });

      return 'queued';
    } catch (error) {
      this.logger.warn(
        `Unable to enqueue document ingestion; processing inline. ${this.getErrorMessage(error)}`,
      );
      this.processInline(job);
      return 'inline';
    }
  }

  async healthCheck(): Promise<string | undefined> {
    if (!this.connection) {
      return 'Redis not configured; document ingestion uses inline fallback';
    }

    const result = await this.connection.ping();

    if (result !== 'PONG') {
      throw new Error('Redis ping failed');
    }

    return undefined;
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
    await this.queue?.close();
    this.connection?.disconnect();
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }

    return 'Unknown error';
  }

  private processInline(job: DocumentIngestionJob): void {
    void this.ingestionService.process(job).catch((error: unknown) => {
      this.logger.error(
        `Inline document ingestion failed for ${job.documentId}`,
        error,
      );
    });
  }
}
