import * as React from "react";
import { toast } from "sonner";
import { DocumentsFilters } from "@/components/documents/documents-filters";
import { DocumentsHeader } from "@/components/documents/documents-header";
import {
  useDeleteDocumentMutation,
  useReindexDocumentMutation,
} from "@/hooks/api-hooks/documents/use-document-mutations";
import { useDocumentsQuery } from "@/hooks/api-hooks/documents/use-documents-query";

import type { DocumentStatus } from "@/types/document.types";
import DocumentsContent from "@/components/documents/document-content";

export default function DocumentsPage() {
  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState<"all" | DocumentStatus>("all");
  const documentsQuery = useDocumentsQuery({
    search: query || undefined,
    status: status === "all" ? undefined : status,
    page: 1,
    limit: 50,
  });
  const deleteMutation = useDeleteDocumentMutation();
  const reindexMutation = useReindexDocumentMutation();
  const documents = documentsQuery.data?.data.items ?? [];
  const totalVectors = documents.reduce((total, document) => total + document.vectorCount, 0);
  const totalDocuments = documentsQuery.data?.data.pagination.total ?? documents.length;

  const remove = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
      toast.success("Document deleted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to delete document");
    }
  };

  const reindex = async (id: string) => {
    try {
      await reindexMutation.mutateAsync(id);
      toast.success("Re-indexing started");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to re-index document");
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <DocumentsHeader totalDocuments={totalDocuments} totalVectors={totalVectors} />
      <DocumentsFilters
        query={query}
        status={status}
        onQueryChange={setQuery}
        onStatusChange={setStatus}
      />
      <DocumentsContent
        documents={documents}
        isError={documentsQuery.isError}
        isLoading={documentsQuery.isLoading}
        onDelete={(documentId) => void remove(documentId)}
        onReindex={(documentId) => void reindex(documentId)}
      />
    </div>
  );
}
