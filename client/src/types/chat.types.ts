export type ChatRole = "user" | "assistant";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  sources?: string[];
};

export type StreamChatPayload = {
  message: string;
  model?: string;
};

export type ChatStreamTokenEvent = {
  event: "token";
  data: {
    content: string;
  };
};

export type ChatStreamDoneEvent = {
  event: "done";
  data: {
    message: "Complete";
  };
};

export type ChatStreamErrorEvent = {
  event: "error";
  data: {
    message: string;
  };
};

export type ChatStreamEvent = ChatStreamTokenEvent | ChatStreamDoneEvent | ChatStreamErrorEvent;
