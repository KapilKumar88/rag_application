import { Inject, Injectable, Logger } from '@nestjs/common';

import {
  CHAT_LLM_PROVIDER,
  type ChatLlmProvider,
} from '../../../services/llm/providers/chat-llm-provider';
import type { StreamChatDto } from './dto/stream-chat.dto';

export type ChatStreamEvent =
  | {
      event: 'token';
      data: {
        content: string;
      };
    }
  | {
      event: 'done';
      data: {
        message: 'Complete';
      };
    }
  | {
      event: 'error';
      data: {
        message: string;
      };
    };

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    @Inject(CHAT_LLM_PROVIDER)
    private readonly llmProvider: ChatLlmProvider,
  ) {}

  async *streamChat(
    payload: StreamChatDto,
    signal: AbortSignal,
  ): AsyncIterable<ChatStreamEvent> {
    try {
      for await (const content of this.llmProvider.stream({
        message: payload.message,
        model: payload.model,
        signal,
      })) {
        yield {
          event: 'token',
          data: { content },
        };
      }

      if (!signal.aborted) {
        yield {
          event: 'done',
          data: { message: 'Complete' },
        };
      }
    } catch (error) {
      if (signal.aborted) {
        return;
      }

      this.logger.error('Failed to stream chat response', error);

      yield {
        event: 'error',
        data: {
          message:
            'Unable to generate a response right now. Please try again soon.',
        },
      };
    }
  }
}
