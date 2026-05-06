export type StreamChatInput = {
  message: string;
  model?: string;
  context?: string;
  signal: AbortSignal;
};

export type ChatTokenUsage = {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
};

export type ChatLlmStreamEvent =
  | {
      type: 'token';
      content: string;
    }
  | {
      type: 'usage';
      usage: ChatTokenUsage;
    };

export type ChatLlmProvider = {
  stream(input: StreamChatInput): AsyncIterable<ChatLlmStreamEvent>;
};

export const CHAT_LLM_PROVIDER = Symbol('CHAT_LLM_PROVIDER');
