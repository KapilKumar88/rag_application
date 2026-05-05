import { Logger } from '@nestjs/common';

import { ChatService } from './chat.service';

import type { ChatStreamEvent } from './chat.service';
import type {
  ChatLlmProvider,
  StreamChatInput,
} from '../../../services/llm/providers/chat-llm-provider';

type StreamMock = (input: StreamChatInput) => AsyncIterable<string>;

type MockedChatLlmProvider = {
  stream: jest.MockedFunction<StreamMock>;
};

async function collectEvents(service: ChatService) {
  const abortController = new AbortController();
  const events: ChatStreamEvent[] = [];

  for await (const event of service.streamChat(
    {
      message: 'Hello',
      model: 'llama3.1:8b',
    },
    abortController.signal,
  )) {
    events.push(event);
  }

  return events;
}

describe('ChatService', () => {
  let provider: MockedChatLlmProvider;
  let service: ChatService;
  let loggerErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    loggerErrorSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    provider = {
      stream: jest.fn<StreamMock>(),
    };
    service = new ChatService(provider as unknown as ChatLlmProvider);
  });

  afterEach(() => {
    loggerErrorSpy.mockRestore();
  });

  it('streams token events and a done event', async () => {
    provider.stream.mockImplementation(async function* () {
      yield 'Hello';
      yield ' world';
    });

    const events = await collectEvents(service);

    expect(provider.stream).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Hello',
        model: 'llama3.1:8b',
      }),
    );
    expect(events).toEqual([
      {
        event: 'token',
        data: { content: 'Hello' },
      },
      {
        event: 'token',
        data: { content: ' world' },
      },
      {
        event: 'done',
        data: { message: 'Complete' },
      },
    ]);
  });

  it('turns provider failures into controlled error events', async () => {
    provider.stream.mockImplementation(async function* () {
      throw new Error('Ollama unavailable');
    });

    const events = await collectEvents(service);

    expect(events).toEqual([
      {
        event: 'error',
        data: {
          message:
            'Unable to generate a response right now. Please try again soon.',
        },
      },
    ]);
  });
});
