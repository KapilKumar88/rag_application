import { ChatConversationDetail } from "@/types/chat.types";
import { ChatDocumentsSheet } from "./chat-documents-sheet";

export default function ChatConversationHeader({
  conversation,
}: Readonly<{ conversation: ChatConversationDetail }>) {
  const documentCountLabel = conversation.documents.length === 1 ? "document" : "documents";

  return (
    <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
      <div className="min-w-0">
        <h1 className="truncate text-sm font-semibold text-foreground">
          {conversation.title ?? "Document chat"}
        </h1>
        <p className="text-xs text-muted-foreground">
          {conversation.documents.length} {documentCountLabel} attached
        </p>
      </div>
      <ChatDocumentsSheet documents={conversation.documents} />
    </div>
  );
}
