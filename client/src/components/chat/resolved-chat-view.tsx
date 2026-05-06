import { ChatConversationDetail, ChatMessage } from "@/types/chat.types";
import { ChatComposer } from "./chat-composer";
import ChatConversationHeader from "./chat-conversation-header";
import ChatMessagesArea from "./chat-message-area";

type ResolvedChatViewProps = {
  canChat: boolean;
  conversation: ChatConversationDetail;
  input: string;
  isEmpty: boolean;
  messageCount: number;
  messages: ChatMessage[];
  showThinkingRow: boolean;
  streaming: boolean;
  totalTokens: number;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  onInputChange: (value: string) => void;
  onPrompt: (prompt: string) => void;
  onSend: () => void;
};

export default function ResolvedChatView({
  canChat,
  conversation,
  input,
  isEmpty,
  messageCount,
  messages,
  showThinkingRow,
  streaming,
  totalTokens,
  scrollRef,
  onInputChange,
  onPrompt,
  onSend,
}: Readonly<ResolvedChatViewProps>) {
  return (
    <>
      <ChatConversationHeader conversation={conversation} />
      <ChatMessagesArea
        isEmpty={isEmpty}
        messages={messages}
        showThinkingRow={showThinkingRow}
        scrollRef={scrollRef}
        onPrompt={onPrompt}
      />
      <ChatComposer
        disabled={!canChat}
        input={input}
        isEmpty={isEmpty}
        messageCount={messageCount}
        streaming={streaming}
        totalTokens={totalTokens}
        onInputChange={onInputChange}
        onSend={onSend}
        onPrompt={onPrompt}
      />
    </>
  );
}
