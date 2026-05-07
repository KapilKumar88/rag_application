import { useMutation } from "@tanstack/react-query";
import { ragService } from "@/services/rag.service";

export function useRagFeedbackMutation() {
  return useMutation({
    mutationFn: ragService.feedback,
  });
}
