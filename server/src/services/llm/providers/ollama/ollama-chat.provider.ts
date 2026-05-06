import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { ChatOllama } from '@langchain/ollama';

import { extractTextContent } from '../../../../common/helpers';
import { isRecord } from '../../../../common/helpers/object.helpers';
import llmConfig from '../../../../config/llm.config';
import type {
  ChatLlmProvider,
  ChatLlmStreamEvent,
  ChatTokenUsage,
  StreamChatInput,
} from '../chat-llm-provider';
import type { ConfigType } from '@nestjs/config';
import promptsConfig from 'src/config/prompts.config';

@Injectable()
export class OllamaChatProvider implements ChatLlmProvider {
  private readonly logger = new Logger(OllamaChatProvider.name);
  private readonly model: ChatOllama;

  constructor(
    @Inject(llmConfig.KEY)
    private readonly config: ConfigType<typeof llmConfig>,
    @Inject(promptsConfig.KEY)
    private readonly prompts: ConfigType<typeof promptsConfig>,
  ) {
    this.model = new ChatOllama({
      baseUrl: this.config.OLLAMA_BASE_URL,
      model: this.config.OLLAMA_CHAT_MODEL,
      temperature: this.config.LLM_TEMPERATURE ?? 0.2,
    });
  }

  async *stream(input: StreamChatInput): AsyncIterable<ChatLlmStreamEvent> {
    try {
      const systemPrompt = input.context
        ? `${this.prompts.CHAT_SYSTEM_PROMPT}

            You are answering in document-bound chat mode. 
            Use only the retrieval context below. 
            If the answer is not supported by the context, say that the selected documents do not contain enough information to answer. 
            Do not use outside knowledge.

            Retrieval context:
            ${input.context}`
        : this.prompts.CHAT_SYSTEM_PROMPT;

      const stream = await this.getModel(input.model).stream(
        [new SystemMessage(systemPrompt), new HumanMessage(input.message)],
        {
          signal: input.signal,
          timeout: this.config.OLLAMA_REQUEST_TIMEOUT_MS,
        },
      );

      for await (const chunk of stream) {
        const content = extractTextContent(chunk.content);
        const usage = this.extractTokenUsage(chunk);

        if (content) {
          yield {
            type: 'token',
            content,
          };
        }

        if (usage) {
          yield {
            type: 'usage',
            usage,
          };
        }
      }
    } catch (error) {
      if (input.signal.aborted) {
        return;
      }

      this.logger.error('Error communicating with Ollama model', error);

      throw new ServiceUnavailableException({
        success: false,
        message:
          'The local Ollama model is unavailable. Please try again soon.',
        data: null,
      });
    }
  }

  private extractTokenUsage(chunk: unknown): ChatTokenUsage | null {
    if (!isRecord(chunk)) {
      return null;
    }

    const usageMetadata = chunk.usage_metadata;

    if (isRecord(usageMetadata)) {
      const inputTokens = this.getNumber(usageMetadata.input_tokens);
      const outputTokens = this.getNumber(usageMetadata.output_tokens);
      const totalTokens = this.getNumber(usageMetadata.total_tokens);

      if (
        inputTokens !== null &&
        outputTokens !== null &&
        totalTokens !== null
      ) {
        return {
          inputTokens,
          outputTokens,
          totalTokens,
        };
      }
    }

    const responseMetadata = chunk.response_metadata;

    if (!isRecord(responseMetadata)) {
      return null;
    }

    const inputTokens = this.getNumber(responseMetadata.prompt_eval_count);
    const outputTokens = this.getNumber(responseMetadata.eval_count);

    if (inputTokens === null || outputTokens === null) {
      return null;
    }

    return {
      inputTokens,
      outputTokens,
      totalTokens: inputTokens + outputTokens,
    };
  }

  private getNumber(value: unknown): number | null {
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  }

  private getModel(modelName: string | undefined): ChatOllama {
    return this.model;
    // if (!modelName || modelName === this.config.OLLAMA_CHAT_MODEL) {
    // }

    // return new ChatOllama({
    //   baseUrl: this.config.OLLAMA_BASE_URL,
    //   model: modelName,
    //   temperature: this.config.LLM_TEMPERATURE ?? 0.2,
    // });
  }
}
