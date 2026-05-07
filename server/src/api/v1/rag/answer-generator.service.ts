import { Inject, Injectable } from '@nestjs/common';

import {
  CHAT_LLM_PROVIDER,
  type ChatLlmProvider,
} from '../../../services/llm/providers/chat-llm-provider';
import llmConfig from '../../../config/llm.config';

import type { RerankedChunk, TokenUsage } from '../../../types/rag.types';
import type { ConfigType } from '@nestjs/config';

export type GeneratedAnswer = {
  answer: string;
  tokenUsage?: TokenUsage;
  modelUsed: string;
};

@Injectable()
export class AnswerGeneratorService {
  constructor(
    @Inject(CHAT_LLM_PROVIDER)
    private readonly llmProvider: ChatLlmProvider,
    @Inject(llmConfig.KEY)
    private readonly config: ConfigType<typeof llmConfig>,
  ) {}

  async generate(params: {
    question: string;
    chunks: RerankedChunk[];
    model?: string;
  }): Promise<GeneratedAnswer> {
    if (params.chunks.length === 0) {
      return {
        answer:
          'The selected documents do not contain enough information to answer that question.',
        modelUsed: params.model ?? this.config.OLLAMA_CHAT_MODEL,
      };
    }

    const abortController = new AbortController();
    let answer = '';
    let tokenUsage: TokenUsage | undefined;

    for await (const event of this.llmProvider.stream({
      message: params.question,
      model: params.model,
      context: this.createContext(params.chunks),
      signal: abortController.signal,
    })) {
      if (event.type === 'token') {
        answer = `${answer}${event.content}`;
        continue;
      }

      tokenUsage = {
        promptTokens: event.usage.inputTokens,
        completionTokens: event.usage.outputTokens,
        totalTokens: event.usage.totalTokens,
      };
    }

    const finalAnswer = answer.trim();

    return {
      answer:
        finalAnswer ||
        'The selected documents do not contain enough information to answer that question.',
      tokenUsage,
      modelUsed: params.model ?? this.config.OLLAMA_CHAT_MODEL,
    };
  }

  private createContext(chunks: RerankedChunk[]): string {
    return chunks
      .map((chunk, index) => {
        const sourceNumber = index + 1;
        const pageLabel = chunk.metadata.pageNumber
          ? `, page ${chunk.metadata.pageNumber}`
          : '';
        const sectionLabel = chunk.metadata.sectionTitle
          ? `, section ${chunk.metadata.sectionTitle}`
          : '';

        return `[Source ${sourceNumber}: ${chunk.metadata.fileName}${pageLabel}${sectionLabel}, chunk ${chunk.chunkId}]
${chunk.text}`;
      })
      .join('\n\n');
  }
}
