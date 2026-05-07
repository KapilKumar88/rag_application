import { Module } from '@nestjs/common';

import { CHAT_LLM_PROVIDER } from './providers/chat-llm-provider';
import { EMBEDDING_PROVIDERS } from './providers/embedding-provider';
import { OllamaChatProvider } from './providers/ollama/ollama-chat.provider';
import { OllamaEmbeddingProvider } from './providers/ollama/ollama-embedding.provider';
import { EmbeddingService } from './embedding.service';
import { OpenAiEmbeddingProvider } from './providers/openai/openai-embedding.provider';

@Module({
  providers: [
    {
      provide: CHAT_LLM_PROVIDER,
      useClass: OllamaChatProvider,
    },
    OpenAiEmbeddingProvider,
    OllamaEmbeddingProvider,
    {
      provide: EMBEDDING_PROVIDERS,
      inject: [OpenAiEmbeddingProvider, OllamaEmbeddingProvider],
      // Register new embedding providers here after implementing EmbeddingProvider.
      useFactory: (
        openAiProvider: OpenAiEmbeddingProvider,
        ollamaProvider: OllamaEmbeddingProvider,
      ) => [openAiProvider, ollamaProvider],
    },
    EmbeddingService,
  ],
  exports: [CHAT_LLM_PROVIDER, EMBEDDING_PROVIDERS, EmbeddingService],
})
export class LlmModule {}
