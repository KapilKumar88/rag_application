export type StreamChatInput = {
  message: string;
  model?: string;
  signal: AbortSignal;
};

export type ChatLlmProvider = {
  stream(input: StreamChatInput): AsyncIterable<string>;
};

export const CHAT_LLM_PROVIDER = Symbol('CHAT_LLM_PROVIDER');
