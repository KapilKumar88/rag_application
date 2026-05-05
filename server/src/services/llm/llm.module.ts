import { Module } from '@nestjs/common';

import { CHAT_LLM_PROVIDER } from './providers/chat-llm-provider';
import { OllamaChatProvider } from './providers/ollama-chat.provider';

@Module({
  providers: [
    {
      provide: CHAT_LLM_PROVIDER,
      useClass: OllamaChatProvider,
    },
  ],
  exports: [CHAT_LLM_PROVIDER],
})
export class LlmModule {}
