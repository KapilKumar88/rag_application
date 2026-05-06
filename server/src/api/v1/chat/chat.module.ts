import { Module } from '@nestjs/common';

import { ChatController } from './chat.controller';
import { ChatRepository } from './chat.repository';
import { ChatService } from './chat.service';
import { LlmModule } from '../../../services/llm/llm.module';
import { VectorModule } from '../../../services/vector/vector.module';

@Module({
  imports: [LlmModule, VectorModule],
  controllers: [ChatController],
  providers: [ChatService, ChatRepository],
})
export class ChatModule {}
