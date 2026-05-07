import * as React from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ChatDocumentSelector } from "@/components/chat/chat-document-selector";
import { ConversationRail } from "@/components/chat/conversation-rail";
import { defaultChatModel } from "@/constants/chat.constants";
import { useCreateChatConversationMutation } from "@/hooks/api-hooks/chat/use-chat-mutations";
import {
  chatConversationsQueryKey,
  useChatConversationQuery,
} from "@/hooks/api-hooks/chat/use-chat-query";
import { queryClient } from "@/lib/query-client";
import { chatService } from "@/services/chat.service";

import type { ChatMessage } from "@/types/chat.types";
import ResolvedChatView from "@/components/chat/resolved-chat-view";
import ChatErrorState from "@/components/chat/chat-error-state";
import ChatLoadingState from "@/components/chat/chat-loading-state";

export default function ChatPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const createConversationMutation = useCreateChatConversationMutation();
  const conversationQuery = useChatConversationQuery(conversationId);
  const conversation = conversationQuery.data?.data;
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [input, setInput] = React.useState("");
  const [streaming, setStreaming] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const abortControllerRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    if (!streaming) {
      setMessages(conversation?.messages ?? []);
    }
  }, [conversation?.messages, conversationId, streaming]);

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

  const createConversation = async (documentIds: string[]) => {
    try {
      const response = await createConversationMutation.mutateAsync({ documentIds });
      navigate(`/app/chat/${response.data.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create chat");
    }
  };

  const send = async (text?: string) => {
    if (!conversationId) return;

    const content = (text ?? input).trim();
    if (!content || streaming) return;

    abortControllerRef.current?.abort();
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    const timestamp = Date.now();
    const assistantMessageId = `a-${timestamp}`;
    const userMsg: ChatMessage = {
      id: `u-${timestamp}`,
      conversationId,
      role: "user",
      content,
    };
    const assistantMsg: ChatMessage = {
      id: assistantMessageId,
      conversationId,
      role: "assistant",
      content: "",
    };

    setMessages((currentMessages) => [...currentMessages, userMsg, assistantMsg]);
    setInput("");
    setStreaming(true);

    try {
      await chatService.streamChat({
        conversationId,
        payload: {
          message: content,
          model: defaultChatModel,
        },
        signal: abortController.signal,
        onToken: (token) => {
          appendAssistantToken(assistantMessageId, token);
        },
        onThinking: (thinking) => {
          appendAssistantThinking(assistantMessageId, thinking);
        },
        onMetadata: (metadata) => {
          applyAssistantMetadata(assistantMessageId, metadata);
        },
        onError: (message) => {
          replaceAssistantContent(assistantMessageId, message);
          toast.error(message);
        },
      });
      await queryClient.invalidateQueries({ queryKey: chatConversationsQueryKey });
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

  const appendAssistantThinking = (messageId: string, content: string) => {
    setMessages((currentMessages) =>
      currentMessages.map((message) =>
        message.id === messageId
          ? { ...message, thinking: [...(message.thinking ?? []), content] }
          : message,
      ),
    );
  };

  const applyAssistantMetadata = (
    messageId: string,
    metadata: {
      requestId: string;
      citations: ChatMessage["citations"];
      confidence: ChatMessage["confidence"];
      usedChunks: string[];
      tokenUsage?: {
        promptTokens: number;
        completionTokens: number;
        totalTokens: number;
      };
    },
  ) => {
    setMessages((currentMessages) =>
      currentMessages.map((message) =>
        message.id === messageId
          ? {
              ...message,
              requestId: metadata.requestId,
              citations: metadata.citations,
              confidence: metadata.confidence,
              usedChunkIds: metadata.usedChunks,
              inputTokens: metadata.tokenUsage?.promptTokens ?? message.inputTokens,
              outputTokens: metadata.tokenUsage?.completionTokens ?? message.outputTokens,
              totalTokens: metadata.tokenUsage?.totalTokens ?? message.totalTokens,
            }
          : message,
      ),
    );
  };

  const startNew = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setMessages([]);
    setStreaming(false);
    navigate("/app/chat");
  };

  const totalTokens = messages.reduce((total, message) => total + (message.totalTokens ?? 0), 0);
  const isEmpty = messages.length === 0;
  const showThinkingRow = streaming && messages.at(-1)?.content === "";
  const visibleMessages = showThinkingRow ? messages.slice(0, -1) : messages;
  const canChat = Boolean(
    conversation?.documents.some((document) => document.status === "indexed"),
  );
  let chatContent: React.ReactNode;

  if (!conversationId) {
    chatContent = (
      <ChatDocumentSelector
        creating={createConversationMutation.isPending}
        onCreate={(documentIds) => void createConversation(documentIds)}
      />
    );
  } else if (conversationQuery.isLoading) {
    chatContent = <ChatLoadingState />;
  } else if (conversationQuery.isError || !conversation) {
    chatContent = <ChatErrorState onNewChat={startNew} />;
  } else {
    chatContent = (
      <ResolvedChatView
        canChat={canChat}
        conversation={conversation}
        input={input}
        isEmpty={isEmpty}
        messageCount={messages.length}
        messages={visibleMessages}
        showThinkingRow={showThinkingRow}
        streaming={streaming}
        totalTokens={totalTokens}
        scrollRef={scrollRef}
        onInputChange={setInput}
        onPrompt={(prompt) => void send(prompt)}
        onSend={() => void send()}
      />
    );
  }

  return (
    <div className="flex h-[calc(100vh-3.5rem)] min-h-0 w-full">
      <ConversationRail onNewChat={startNew} />

      <div className="flex min-w-0 flex-1 flex-col">{chatContent}</div>
    </div>
  );
}
