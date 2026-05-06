import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";
import { chatService } from "@/services/chat.service";
import { chatConversationsQueryKey } from "./use-chat-query";

export function useCreateChatConversationMutation() {
  return useMutation({
    mutationFn: chatService.createConversation,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chatConversationsQueryKey });
    },
  });
}

export function useUpdateChatConversationDocumentsMutation() {
  return useMutation({
    mutationFn: (params: { conversationId: string; documentIds: string[] }) =>
      chatService.updateConversationDocuments(params.conversationId, {
        documentIds: params.documentIds,
      }),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: chatConversationsQueryKey });
      void queryClient.invalidateQueries({
        queryKey: [...chatConversationsQueryKey, variables.conversationId],
      });
    },
  });
}
