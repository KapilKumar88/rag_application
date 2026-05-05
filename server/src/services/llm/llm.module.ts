import { Module } from '@nestjs/common';

import { CHAT_LLM_PROVIDER } from './providers/chat-llm-provider';
import { EMBEDDING_PROVIDER } from './providers/embedding-provider';
import { OllamaChatProvider } from './providers/ollama/ollama-chat.provider';
import { OllamaEmbeddingProvider } from './providers/ollama/ollama-embedding.provider';

@Module({
  providers: [
    {
      provide: CHAT_LLM_PROVIDER,
      useClass: OllamaChatProvider,
    },
    {
      provide: EMBEDDING_PROVIDER,
      useClass: OllamaEmbeddingProvider,
    },
  ],
  exports: [CHAT_LLM_PROVIDER, EMBEDDING_PROVIDER],
})
export class LlmModule {}
