import { DocumentItem } from "@/types/document.types";
import { DocumentsErrorState, DocumentsLoadingState } from "./documents-state";
import { DocumentsEmptyState } from "./documents-empty-state";
import { DocumentsTable } from "./documents-table";

type DocumentsContentProps = {
  documents: DocumentItem[];
  isError: boolean;
  isLoading: boolean;
  selectedDocumentIds?: string[];
  onSelectionChange?: (documentIds: string[]) => void;
  onDelete: (documentId: string) => void;
  onReindex: (documentId: string) => void;
};

export default function DocumentsContent({
  documents,
  isError,
  isLoading,
  selectedDocumentIds,
  onSelectionChange,
  onDelete,
  onReindex,
}: Readonly<DocumentsContentProps>) {
  if (isLoading) {
    return <DocumentsLoadingState />;
  }

  if (isError) {
    return <DocumentsErrorState />;
  }

  if (documents.length === 0) {
    return <DocumentsEmptyState />;
  }

  return (
    <DocumentsTable
      documents={documents}
      selectedDocumentIds={selectedDocumentIds}
      onSelectionChange={onSelectionChange}
      onDelete={onDelete}
      onReindex={onReindex}
    />
  );
}
