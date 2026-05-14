import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './api/v1/auth/auth.module';
import { ChatModule } from './api/v1/chat/chat.module';
import { DatabaseModule } from './services/database/database.module';
import { validateEnv } from './config/validate-env';
import appConfig from './config/app.config';
import databaseConfig from './config/database.config';
import llmConfig from './config/llm.config';
import { SessionAuthGuard } from './guard/auth/session-auth.guard';
import { RateLimitGuard } from './guard/rate-limit/rate-limit.guard';
import promptsConfig from './config/prompts.config';
import documentsConfig from './config/documents.config';
import queueConfig from './config/queue.config';
import vectorConfig from './config/vector.config';
import { DocumentsModule } from './api/v1/documents/documents.module';
import ragConfig from './config/rag.config';
import { RagModule } from './api/v1/rag/rag.module';
import ocrConfig from './config/ocr.config';
import { HealthModule } from './api/v1/health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      cache: true,
      isGlobal: true,
      validate: validateEnv,
      load: [
        appConfig,
        databaseConfig,
        llmConfig,
        promptsConfig,
        documentsConfig,
        queueConfig,
        vectorConfig,
        ragConfig,
        ocrConfig,
      ],
    }),
    DatabaseModule,
    AuthModule,
    ChatModule,
    DocumentsModule,
    HealthModule,
    RagModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: SessionAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RateLimitGuard,
    },
  ],
})
export class AppModule {}
