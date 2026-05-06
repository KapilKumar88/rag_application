import { useQuery } from "@tanstack/react-query";
import { chatService } from "@/services/chat.service";

export const chatConversationsQueryKey = ["chat", "conversations"] as const;

export function useChatConversationsQuery() {
  return useQuery({
    queryKey: chatConversationsQueryKey,
    queryFn: chatService.listConversations,
  });
}

export function useChatConversationQuery(conversationId: string | undefined) {
  return useQuery({
    queryKey: [...chatConversationsQueryKey, conversationId],
    queryFn: () => chatService.getConversation(conversationId ?? ""),
    enabled: Boolean(conversationId),
  });
}
