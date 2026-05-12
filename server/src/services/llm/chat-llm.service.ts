import { Inject, Injectable } from '@nestjs/common';

import llmConfig from '../../config/llm.config';
import {
  CHAT_LLM_PROVIDERS,
  type ChatLlmProvider,
  type ChatLlmStreamEvent,
  type StreamChatInput,
} from './providers/chat-llm-provider';

import type { ConfigType } from '@nestjs/config';

@Injectable()
export class ChatLlmService implements ChatLlmProvider {
  constructor(
    @Inject(CHAT_LLM_PROVIDERS)
    private readonly providers: ChatLlmProvider[],
    @Inject(llmConfig.KEY)
    private readonly config: ConfigType<typeof llmConfig>,
  ) {}

  get name() {
    return this.getSelectedProvider().name;
  }

  isConfigured(): boolean {
    return this.getSelectedProvider().isConfigured();
  }

  getModelName(): string {
    return this.getSelectedProvider().getModelName();
  }

  stream(input: StreamChatInput): AsyncIterable<ChatLlmStreamEvent> {
    const provider = this.getSelectedProvider();

    if (!provider.isConfigured()) {
      throw new Error(`LLM provider "${provider.name}" is not configured`);
    }

    return provider.stream(input);
  }

  private getSelectedProvider(): ChatLlmProvider {
    const provider = this.providers.find(
      (item) => item.name === this.config.LLM_PROVIDER,
    );

    if (!provider) {
      throw new Error(
        `LLM provider "${this.config.LLM_PROVIDER}" is not registered`,
      );
    }

    return provider;
  }
}
