import { ChatMessage } from "@/types/chat.types";
import { EmptyChatState } from "./empty-chat-state";
import { MessageRow } from "./message-row";
import { ThinkingRow } from "./thinking-row";

type ChatMessagesAreaProps = {
  isEmpty: boolean;
  messages: ChatMessage[];
  showThinkingRow: boolean;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  onPrompt: (prompt: string) => void;
};

export default function ChatMessagesArea({
  isEmpty,
  messages,
  showThinkingRow,
  scrollRef,
  onPrompt,
}: Readonly<ChatMessagesAreaProps>) {
  if (isEmpty) {
    return <EmptyChatState onPrompt={onPrompt} />;
  }

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:py-8">
        <div className="space-y-6">
          {messages.map((message) => (
            <MessageRow key={message.id} message={message} />
          ))}
          {showThinkingRow && <ThinkingRow />}
        </div>
      </div>
    </div>
  );
}
