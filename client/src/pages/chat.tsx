import * as React from "react";
import { toast } from "sonner";
import { ChatComposer } from "@/components/chat/chat-composer";
import { ConversationRail } from "@/components/chat/conversation-rail";
import { EmptyChatState } from "@/components/chat/empty-chat-state";
import { MessageRow } from "@/components/chat/message-row";
import { ThinkingRow } from "@/components/chat/thinking-row";
import { defaultChatModel } from "@/constants/chat.constants";
import { chatService } from "@/services/chat.service";

import type { ChatMessage } from "@/types/chat.types";

export default function ChatPage() {
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [input, setInput] = React.useState("");
  const [streaming, setStreaming] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const abortControllerRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, streaming]);

  React.useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const send = async (text?: string) => {
    const content = (text ?? input).trim();
    if (!content || streaming) return;

    abortControllerRef.current?.abort();
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    const timestamp = Date.now();
    const assistantMessageId = `a-${timestamp}`;
    const userMsg: ChatMessage = {
      id: `u-${timestamp}`,
      role: "user",
      content,
    };
    const assistantMsg: ChatMessage = {
      id: assistantMessageId,
      role: "assistant",
      content: "",
    };

    setMessages((currentMessages) => [...currentMessages, userMsg, assistantMsg]);
    setInput("");
    setStreaming(true);

    try {
      await chatService.streamChat({
        payload: {
          message: content,
          model: defaultChatModel,
        },
        signal: abortController.signal,
        onToken: (token) => {
          appendAssistantToken(assistantMessageId, token);
        },
        onError: (message) => {
          replaceAssistantContent(assistantMessageId, message);
          toast.error(message);
        },
      });
    } catch (error) {
      if (abortController.signal.aborted) {
        return;
      }

      const errorMessage =
        error instanceof Error
          ? error.message
          : "Unable to generate a response right now. Please try again soon.";

      replaceAssistantContent(assistantMessageId, errorMessage);
      toast.error(errorMessage);
    } finally {
      if (abortControllerRef.current === abortController) {
        abortControllerRef.current = null;
      }

      if (!abortController.signal.aborted) {
        setStreaming(false);
      }
    }
  };

  const appendAssistantToken = (messageId: string, token: string) => {
    setMessages((currentMessages) =>
      currentMessages.map((message) =>
        message.id === messageId ? { ...message, content: `${message.content}${token}` } : message,
      ),
    );
  };

  const replaceAssistantContent = (messageId: string, content: string) => {
    setMessages((currentMessages) =>
      currentMessages.map((message) =>
        message.id === messageId ? { ...message, content } : message,
      ),
    );
  };

  const startNew = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setMessages([]);
    setStreaming(false);
  };

  const totalTokens = messages.length * 312;
  const isEmpty = messages.length === 0;
  const showThinkingRow = streaming && messages.at(-1)?.content === "";
  const visibleMessages = showThinkingRow ? messages.slice(0, -1) : messages;

  return (
    <div className="flex h-[calc(100vh-3.5rem)] min-h-0 w-full">
      <ConversationRail onNewChat={startNew} />

      <div className="flex min-w-0 flex-1 flex-col">
        {isEmpty ? (
          <EmptyChatState onPrompt={(prompt) => void send(prompt)} />
        ) : (
          <div ref={scrollRef} className="flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:py-8">
              <div className="space-y-6">
                {visibleMessages.map((message) => (
                  <MessageRow key={message.id} message={message} />
                ))}
                {showThinkingRow && <ThinkingRow />}
              </div>
            </div>
          </div>
        )}

        <ChatComposer
          input={input}
          isEmpty={isEmpty}
          messageCount={messages.length}
          streaming={streaming}
          totalTokens={totalTokens}
          onInputChange={setInput}
          onSend={() => void send()}
          onPrompt={(prompt) => void send(prompt)}
        />
      </div>
    </div>
  );
}
