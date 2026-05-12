import { Module } from '@nestjs/common';

import {
  CHAT_LLM_PROVIDER,
  CHAT_LLM_PROVIDERS,
} from './providers/chat-llm-provider';
import { EMBEDDING_PROVIDERS } from './providers/embedding-provider';
import { ChatLlmService } from './chat-llm.service';
import { HuggingFaceChatProvider } from './providers/huggingface/huggingface-chat.provider';
import { HuggingFaceEmbeddingProvider } from './providers/huggingface/huggingface-embedding.provider';
import { OllamaChatProvider } from './providers/ollama/ollama-chat.provider';
import { OllamaEmbeddingProvider } from './providers/ollama/ollama-embedding.provider';
import { EmbeddingService } from './embedding.service';
import { OpenAiChatProvider } from './providers/openai/openai-chat.provider';
import { OpenAiEmbeddingProvider } from './providers/openai/openai-embedding.provider';

@Module({
  providers: [
    {
      provide: CHAT_LLM_PROVIDER,
      useClass: ChatLlmService,
    },
    HuggingFaceChatProvider,
    OpenAiChatProvider,
    OllamaChatProvider,
    {
      provide: CHAT_LLM_PROVIDERS,
      inject: [HuggingFaceChatProvider, OpenAiChatProvider, OllamaChatProvider],
      useFactory: (
        huggingFaceProvider: HuggingFaceChatProvider,
        openAiProvider: OpenAiChatProvider,
        ollamaProvider: OllamaChatProvider,
      ) => [huggingFaceProvider, openAiProvider, ollamaProvider],
    },
    HuggingFaceEmbeddingProvider,
    OpenAiEmbeddingProvider,
    OllamaEmbeddingProvider,
    {
      provide: EMBEDDING_PROVIDERS,
      inject: [
        HuggingFaceEmbeddingProvider,
        OpenAiEmbeddingProvider,
        OllamaEmbeddingProvider,
      ],
      // Register new embedding providers here after implementing EmbeddingProvider.
      useFactory: (
        huggingFaceProvider: HuggingFaceEmbeddingProvider,
        openAiProvider: OpenAiEmbeddingProvider,
        ollamaProvider: OllamaEmbeddingProvider,
      ) => [huggingFaceProvider, openAiProvider, ollamaProvider],
    },
    EmbeddingService,
  ],
  exports: [CHAT_LLM_PROVIDER, EMBEDDING_PROVIDERS, EmbeddingService],
})
export class LlmModule {}
