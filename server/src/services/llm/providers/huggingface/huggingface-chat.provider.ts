import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  InferenceClient,
  type InferenceProviderOrPolicy,
} from '@huggingface/inference';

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
export class HuggingFaceChatProvider implements ChatLlmProvider {
  readonly name = LlmProvider.HUGGINGFACE;

  private readonly logger = new Logger(HuggingFaceChatProvider.name);

  constructor(
    @Inject(llmConfig.KEY)
    private readonly config: ConfigType<typeof llmConfig>,
    @Inject(promptsConfig.KEY)
    private readonly prompts: ConfigType<typeof promptsConfig>,
  ) {}

  isConfigured(): boolean {
    return Boolean(
      this.config.HUGGINGFACE_API_KEY &&
      this.config.HUGGINGFACE_CHAT_MODEL &&
      (this.config.HUGGINGFACE_ENDPOINT_URL ||
        this.config.HUGGINGFACE_INFERENCE_PROVIDER),
    );
  }

  getModelName(): string {
    return this.config.HUGGINGFACE_CHAT_MODEL;
  }

  async *stream(input: StreamChatInput): AsyncIterable<ChatLlmStreamEvent> {
    const abortController = new AbortController();
    const timeout = setTimeout(
      () => abortController.abort(),
      this.config.HUGGINGFACE_REQUEST_TIMEOUT_MS,
    );
    const abortListener = () => abortController.abort();

    input.signal.addEventListener('abort', abortListener, { once: true });

    try {
      const stream = this.createClient().chatCompletionStream(
        {
          model: input.model ?? this.config.HUGGINGFACE_CHAT_MODEL,
          provider: this.config
            .HUGGINGFACE_INFERENCE_PROVIDER as InferenceProviderOrPolicy,
          messages: [
            {
              role: 'system',
              content: this.createSystemPrompt(input.context),
            },
            {
              role: 'user',
              content: input.message,
            },
          ],
          temperature: this.config.LLM_TEMPERATURE,
          stream: true,
        },
        {
          signal: abortController.signal,
        },
      );

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content;
        const usage = this.extractTokenUsage(chunk.usage);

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

      this.logger.error('Error communicating with Hugging Face model', error);

      throw new ServiceUnavailableException({
        success: false,
        message:
          'The Hugging Face chat model is unavailable. Please try again soon.',
        data: null,
      });
    } finally {
      clearTimeout(timeout);
      input.signal.removeEventListener('abort', abortListener);
    }
  }

  private createClient(): InferenceClient {
    if (this.config.HUGGINGFACE_ENDPOINT_URL) {
      return new InferenceClient(this.config.HUGGINGFACE_API_KEY, {
        endpointUrl: this.config.HUGGINGFACE_ENDPOINT_URL,
      });
    }

    return new InferenceClient(this.config.HUGGINGFACE_API_KEY);
  }

  private createSystemPrompt(context: string | undefined): string {
    return createChatSystemPrompt(this.prompts, context);
  }

  private extractTokenUsage(usage: unknown): ChatTokenUsage | null {
    if (!this.isUsageRecord(usage)) {
      return null;
    }

    return {
      inputTokens: usage.prompt_tokens,
      outputTokens: usage.completion_tokens,
      totalTokens: usage.total_tokens,
    };
  }

  private isUsageRecord(value: unknown): value is {
    completion_tokens: number;
    prompt_tokens: number;
    total_tokens: number;
  } {
    return (
      typeof value === 'object' &&
      value !== null &&
      'completion_tokens' in value &&
      'prompt_tokens' in value &&
      'total_tokens' in value &&
      typeof value.completion_tokens === 'number' &&
      typeof value.prompt_tokens === 'number' &&
      typeof value.total_tokens === 'number'
    );
  }
}
