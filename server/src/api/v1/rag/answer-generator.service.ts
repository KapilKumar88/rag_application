import { Inject, Injectable } from '@nestjs/common';

import {
  CHAT_LLM_PROVIDER,
  type ChatLlmProvider,
} from '../../../services/llm/providers/chat-llm-provider';

import type { RerankedChunk, TokenUsage } from '../../../types/rag.types';

type SourceContextMetadata = {
  sourceId: string;
  sourceNumber: number;
  fileName: string;
  pageNumber?: number;
  sectionTitle?: string;
  chunkId: string;
};

export type GeneratedAnswer = {
  answer: string;
  tokenUsage?: TokenUsage;
  modelUsed: string;
};

export type AnswerGenerationStreamEvent =
  | {
      type: 'token';
      content: string;
    }
  | {
      type: 'result';
      result: GeneratedAnswer;
    };

@Injectable()
export class AnswerGeneratorService {
  constructor(
    @Inject(CHAT_LLM_PROVIDER)
    private readonly llmProvider: ChatLlmProvider,
  ) {}

  async generate(params: {
    question: string;
    chunks: RerankedChunk[];
    model?: string;
    signal?: AbortSignal;
  }): Promise<GeneratedAnswer> {
    let result: GeneratedAnswer | null = null;

    for await (const event of this.stream(params)) {
      if (event.type === 'result') {
        result = event.result;
      }
    }

    if (!result) {
      return this.createInsufficientContextAnswer(params.model);
    }

    return result;
  }

  async *stream(params: {
    question: string;
    chunks: RerankedChunk[];
    model?: string;
    signal?: AbortSignal;
  }): AsyncIterable<AnswerGenerationStreamEvent> {
    if (params.chunks.length === 0) {
      const result = this.createInsufficientContextAnswer(params.model);

      yield {
        type: 'token',
        content: result.answer,
      };
      yield {
        type: 'result',
        result,
      };
      return;
    }

    let answer = '';
    let tokenUsage: TokenUsage | undefined;

    for await (const event of this.llmProvider.stream({
      message: params.question,
      model: params.model,
      context: this.createContext(params.chunks),
      signal: params.signal ?? new AbortController().signal,
    })) {
      if (event.type === 'token') {
        answer = `${answer}${event.content}`;
        yield {
          type: 'token',
          content: event.content,
        };
        continue;
      }

      tokenUsage = {
        promptTokens: event.usage.inputTokens,
        completionTokens: event.usage.outputTokens,
        totalTokens: event.usage.totalTokens,
      };
    }

    const finalAnswer = answer.trim();

    yield {
      type: 'result',
      result: {
        answer:
          finalAnswer ||
          'The selected documents do not contain enough information to answer that question.',
        tokenUsage,
        modelUsed: params.model ?? this.llmProvider.getModelName(),
      },
    };
  }

  private createInsufficientContextAnswer(model?: string): GeneratedAnswer {
    return {
      answer:
        'The selected documents do not contain enough information to answer that question.',
      modelUsed: model ?? this.llmProvider.getModelName(),
    };
  }

  private createContext(chunks: RerankedChunk[]): string {
    return chunks
      .map((chunk, index) => {
        const sourceNumber = index + 1;
        const sourceId = `S${sourceNumber}`;
        const metadata: SourceContextMetadata = {
          sourceId,
          sourceNumber,
          fileName: chunk.metadata.fileName,
          pageNumber: chunk.metadata.pageNumber,
          sectionTitle: chunk.metadata.sectionTitle,
          chunkId: chunk.chunkId,
        };

        return `<retrieved_source>
              <source_metadata>${JSON.stringify(metadata)}</source_metadata>
              <source_text><![CDATA[
              ${this.escapeCdata(chunk.text)}
              ]]></source_text>
              </retrieved_source>`;
      })
      .join('\n\n');
  }

  private escapeCdata(value: string): string {
    return value.replaceAll(']]>', ']]]]><![CDATA[>');
  }
}
