import { useQuery } from "@tanstack/react-query";
import { documentService } from "@/services/document.service";
import { documentsQueryKey } from "./use-document-mutations";

import type { DocumentListQuery } from "@/types/document.types";

export function useDocumentsQuery(query: DocumentListQuery) {
  return useQuery({
    queryKey: [...documentsQueryKey, query],
    queryFn: () => documentService.list(query),
  });
}
