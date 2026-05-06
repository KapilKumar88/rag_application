import * as React from "react";
import { useNavigate } from "react-router-dom";
import { MessageSquarePlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DocumentsFilters } from "@/components/documents/documents-filters";
import { DocumentsHeader } from "@/components/documents/documents-header";
import { useCreateChatConversationMutation } from "@/hooks/api-hooks/chat/use-chat-mutations";
import {
  useDeleteDocumentMutation,
  useReindexDocumentMutation,
} from "@/hooks/api-hooks/documents/use-document-mutations";
import { useDocumentsQuery } from "@/hooks/api-hooks/documents/use-documents-query";

import type { DocumentStatus } from "@/types/document.types";
import DocumentsContent from "@/components/documents/document-content";

export default function DocumentsPage() {
  const navigate = useNavigate();
  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState<"all" | DocumentStatus>("all");
  const [selectedDocumentIds, setSelectedDocumentIds] = React.useState<string[]>([]);
  const documentsQuery = useDocumentsQuery({
    search: query || undefined,
    status: status === "all" ? undefined : status,
    page: 1,
    limit: 50,
  });
  const deleteMutation = useDeleteDocumentMutation();
  const reindexMutation = useReindexDocumentMutation();
  const createConversationMutation = useCreateChatConversationMutation();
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

  const startChatWithSelected = async () => {
    try {
      const response = await createConversationMutation.mutateAsync({
        documentIds: selectedDocumentIds,
      });

      navigate(`/app/chat/${response.data.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create chat");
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
      <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3">
        <p className="text-sm text-muted-foreground">
          {selectedDocumentIds.length} indexed document
          {selectedDocumentIds.length === 1 ? "" : "s"} selected
        </p>
        <Button
          className="gap-2"
          disabled={selectedDocumentIds.length === 0 || createConversationMutation.isPending}
          onClick={() => void startChatWithSelected()}
        >
          <MessageSquarePlus className="h-4 w-4" />
          {createConversationMutation.isPending ? "Creating..." : "Chat with selected"}
        </Button>
      </div>
      <DocumentsContent
        documents={documents}
        isError={documentsQuery.isError}
        isLoading={documentsQuery.isLoading}
        selectedDocumentIds={selectedDocumentIds}
        onSelectionChange={setSelectedDocumentIds}
        onDelete={(documentId) => void remove(documentId)}
        onReindex={(documentId) => void reindex(documentId)}
      />
    </div>
  );
}
