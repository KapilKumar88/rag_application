import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { ChatOpenAI } from '@langchain/openai';

import { extractTextContent } from '../../../../common/helpers';
import { isRecord } from '../../../../common/helpers/object.helpers';
import llmConfig, { LlmProvider } from '../../../../config/llm.config';
import promptsConfig, {
  createChatSystemPrompt,
} from '../../../../config/prompts.config';

import type {
  ChatLlmProvider,
  ChatLlmStreamEvent,
  ChatTokenUsage,
  StreamChatInput,
} from '../chat-llm-provider';
import type { ConfigType } from '@nestjs/config';

@Injectable()
export class OpenAiChatProvider implements ChatLlmProvider {
  readonly name = LlmProvider.OPENAI;

  private readonly logger = new Logger(OpenAiChatProvider.name);

  constructor(
    @Inject(llmConfig.KEY)
    private readonly config: ConfigType<typeof llmConfig>,
    @Inject(promptsConfig.KEY)
    private readonly prompts: ConfigType<typeof promptsConfig>,
  ) {}

  isConfigured(): boolean {
    return Boolean(
      this.config.OPENAI_API_KEY &&
      this.config.OPENAI_BASE_URL &&
      this.config.OPEN_AI_CHAT_MODEL,
    );
  }

  getModelName(): string {
    return this.config.OPEN_AI_CHAT_MODEL;
  }

  async *stream(input: StreamChatInput): AsyncIterable<ChatLlmStreamEvent> {
    try {
      const stream = await this.createModel(input.model).stream(
        [
          new SystemMessage(this.createSystemPrompt(input.context)),
          new HumanMessage(input.message),
        ],
        {
          signal: input.signal,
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

      this.logger.error('Error communicating with OpenAI model', error);

      throw new ServiceUnavailableException({
        success: false,
        message: 'The OpenAI chat model is unavailable. Please try again soon.',
        data: null,
      });
    }
  }

  private createModel(modelName: string | undefined): ChatOpenAI {
    return new ChatOpenAI({
      apiKey: this.config.OPENAI_API_KEY,
      model: modelName ?? this.config.OPEN_AI_CHAT_MODEL,
      temperature: this.config.LLM_TEMPERATURE,
      timeout: this.config.OPENAI_REQUEST_TIMEOUT_MS,
      configuration: {
        baseURL: this.config.OPENAI_BASE_URL,
      },
    });
  }

  private createSystemPrompt(context: string | undefined): string {
    return createChatSystemPrompt(this.prompts, context);
  }

  private extractTokenUsage(chunk: unknown): ChatTokenUsage | null {
    if (!isRecord(chunk)) {
      return null;
    }

    const usageMetadata = chunk.usage_metadata;

    if (!isRecord(usageMetadata)) {
      return null;
    }

    const inputTokens = this.getNumber(usageMetadata.input_tokens);
    const outputTokens = this.getNumber(usageMetadata.output_tokens);
    const totalTokens = this.getNumber(usageMetadata.total_tokens);

    if (inputTokens === null || outputTokens === null || totalTokens === null) {
      return null;
    }

    return {
      inputTokens,
      outputTokens,
      totalTokens,
    };
  }

  private getNumber(value: unknown): number | null {
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  }
}
