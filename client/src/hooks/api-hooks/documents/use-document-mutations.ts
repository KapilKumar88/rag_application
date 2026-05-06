import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";
import { documentService } from "@/services/document.service";

export const documentsQueryKey = ["documents"] as const;

export function useUploadDocumentMutation() {
  return useMutation({
    mutationFn: documentService.upload,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: documentsQueryKey });
    },
  });
}

export function useDeleteDocumentMutation() {
  return useMutation({
    mutationFn: documentService.delete,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: documentsQueryKey });
    },
  });
}

export function useReindexDocumentMutation() {
  return useMutation({
    mutationFn: documentService.reindex,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: documentsQueryKey });
    },
  });
}
