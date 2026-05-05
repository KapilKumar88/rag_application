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
import promptsConfig from './config/prompts.config';

@Module({
  imports: [
    ConfigModule.forRoot({
      cache: true,
      isGlobal: true,
      validate: validateEnv,
      load: [appConfig, databaseConfig, llmConfig, promptsConfig],
    }),
    DatabaseModule,
    AuthModule,
    ChatModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: SessionAuthGuard,
    },
  ],
})
export class AppModule {}
