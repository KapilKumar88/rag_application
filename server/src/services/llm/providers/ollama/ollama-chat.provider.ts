import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { ChatOllama } from '@langchain/ollama';

import { extractTextContent } from '../../../../common/helpers';
import llmConfig from '../../../../config/llm.config';
import type { ChatLlmProvider, StreamChatInput } from '../chat-llm-provider';
import type { ConfigType } from '@nestjs/config';
import promptsConfig from 'src/config/prompts.config';

@Injectable()
export class OllamaChatProvider implements ChatLlmProvider {
  constructor(
    @Inject(llmConfig.KEY)
    private readonly config: ConfigType<typeof llmConfig>,
    @Inject(promptsConfig.KEY)
    private readonly prompts: ConfigType<typeof promptsConfig>,
  ) {}

  async *stream(input: StreamChatInput): AsyncIterable<string> {
    const model = new ChatOllama({
      baseUrl: this.config.OLLAMA_BASE_URL,
      model: input.model ?? this.config.OLLAMA_CHAT_MODEL,
      temperature: this.config.LLM_TEMPERATURE ?? 0.2,
    });

    try {
      const stream = await model.stream(
        [
          new SystemMessage(this.prompts.CHAT_SYSTEM_PROMPT),
          new HumanMessage(input.message),
        ],
        {
          signal: input.signal,
          timeout: this.config.OLLAMA_REQUEST_TIMEOUT_MS,
        },
      );

      for await (const chunk of stream) {
        const content = extractTextContent(chunk.content);

        if (content) {
          yield content;
        }
      }
    } catch {
      if (input.signal.aborted) {
        return;
      }

      throw new ServiceUnavailableException({
        success: false,
        message:
          'The local Ollama model is unavailable. Please try again soon.',
        data: null,
      });
    }
  }
}
