import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';

import documentsConfig from '../../../config/documents.config';
import { LlmModule } from '../../../services/llm/llm.module';
import { OcrModule } from '../../../services/ocr/ocr.module';
import { VectorModule } from '../../../services/vector/vector.module';
import { DocumentChunkerService } from './chunk-document/document-chunker.service';
import { DocumentFileValidator } from './document-validator/document-file.validator';
import { DocumentIngestionQueueService } from './document-ingestion/document-ingestion-queue.service';
import { DocumentIngestionService } from './document-ingestion/document-ingestion.service';
import { CsvParseService } from './parse-document/csv-parse.service';
import { DocxParseService } from './parse-document/docx-parse.service';
import { DocumentParserService } from './parse-document/document-parser.service';
import { ImageParseService } from './parse-document/image-parse.service';
import { MdParseService } from './parse-document/md-parse.service';
import { PdfParseService } from './parse-document/pdf-parse.service';
import { TextParseService } from './parse-document/text-parse.service';
import { XlsxParseService } from './parse-document/xlsx-parse.service';
import { DocumentStorageService } from './storage/document-storage.service';
import { DocumentsController } from './documents.controller';
import { DocumentsRepository } from './documents.repository';
import { DocumentsService } from './documents.service';

import type { ConfigType } from '@nestjs/config';

@Module({
  imports: [
    LlmModule,
    OcrModule,
    VectorModule,
    MulterModule.registerAsync({
      inject: [documentsConfig.KEY],
      useFactory: (config: ConfigType<typeof documentsConfig>) => ({
        limits: {
          fileSize: config.DOCUMENT_MAX_UPLOAD_BYTES,
          files: 1,
        },
      }),
    }),
  ],
  controllers: [DocumentsController],
  providers: [
    DocumentChunkerService,
    DocumentFileValidator,
    DocumentIngestionQueueService,
    DocumentIngestionService,
    DocumentParserService,
    DocumentStorageService,
    CsvParseService,
    DocxParseService,
    ImageParseService,
    MdParseService,
    PdfParseService,
    TextParseService,
    XlsxParseService,
    DocumentsRepository,
    DocumentsService,
  ],
  exports: [DocumentIngestionQueueService],
})
export class DocumentsModule {}
