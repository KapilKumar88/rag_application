import { Link, useParams } from "react-router-dom";
import { FileText, MessageSquare, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useChatConversationsQuery } from "@/hooks/api-hooks/chat/use-chat-query";
import { cn } from "@/lib/utils";

type ConversationRailProps = {
  onNewChat: () => void;
};

export function ConversationRail({ onNewChat }: Readonly<ConversationRailProps>) {
  const { conversationId } = useParams();
  const conversationsQuery = useChatConversationsQuery();
  const conversations = conversationsQuery.data?.data.items ?? [];

  return (
    <aside className="hidden w-72 shrink-0 flex-col border-r border-border bg-sidebar/40 lg:flex">
      <div className="border-b border-border p-3">
        <Button onClick={onNewChat} variant="outline" className="w-full justify-start gap-2">
          <Plus className="h-4 w-4" /> New chat
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {conversationsQuery.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : (
          <div className="space-y-1">
            {conversations.map((conversation) => {
              const active = conversation.id === conversationId;
              const title = conversation.title ?? "Untitled chat";

              return (
                <Link
                  key={conversation.id}
                  to={`/app/chat/${conversation.id}`}
                  className={cn(
                    "block rounded-md px-3 py-2 text-sm transition-colors hover:bg-sidebar-accent",
                    active && "bg-sidebar-accent text-sidebar-accent-foreground",
                  )}
                >
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 shrink-0" />
                    <span className="truncate font-medium">{title}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                    <FileText className="h-3 w-3" />
                    {conversation.documents.length} document
                    {conversation.documents.length === 1 ? "" : "s"}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
