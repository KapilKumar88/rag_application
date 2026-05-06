import * as React from "react";
import { FileText, MessageSquarePlus, Search, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { UploadDialog } from "@/components/app/upload-dialog";
import { DocumentFileIcon } from "@/components/documents/document-file-icon";
import { DocumentStatusBadge } from "@/components/documents/document-status-badge";
import { useDocumentsQuery } from "@/hooks/api-hooks/documents/use-documents-query";
import { formatBytes } from "@/helpers";

import type { DocumentItem } from "@/types/document.types";

type ChatDocumentSelectorProps = {
  creating: boolean;
  onCreate: (documentIds: string[]) => void;
};

export function ChatDocumentSelector({ creating, onCreate }: Readonly<ChatDocumentSelectorProps>) {
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [search, setSearch] = React.useState("");
  const deferredSearch = React.useDeferredValue(search.trim());
  const documentsQuery = useDocumentsQuery({
    page: 1,
    limit: 100,
    status: "indexed",
    search: deferredSearch || undefined,
  });
  const documents = documentsQuery.data?.data.items ?? [];
  const totalIndexedDocuments = documentsQuery.data?.data.pagination.total ?? documents.length;

  const toggleDocument = (documentId: string) => {
    setSelectedIds((currentIds) => {
      if (currentIds.includes(documentId)) {
        return currentIds.filter((id) => id !== documentId);
      }

      return [...currentIds, documentId];
    });
  };

  const createChat = () => {
    if (selectedIds.length === 0) return;
    onCreate(selectedIds);
  };

  return (
    <div className="flex flex-1 items-center justify-center overflow-y-auto px-4 py-8">
      <div className="w-full max-w-3xl">
        <DocumentSelectorHeader />
        <DocumentSearch value={search} onChange={setSearch} />
        <DocumentSelectorContent
          documents={documents}
          isLoading={documentsQuery.isLoading}
          search={deferredSearch}
          selectedIds={selectedIds}
          onToggle={toggleDocument}
        />
        <DocumentSelectorFooter
          creating={creating}
          selectedCount={selectedIds.length}
          totalIndexedDocuments={totalIndexedDocuments}
          onCreate={createChat}
        />
      </div>
    </div>
  );
}

function DocumentSelectorHeader() {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div className="mb-3 grid h-12 w-12 place-items-center rounded-lg bg-accent text-accent-foreground">
          <FileText className="h-5 w-5" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Select documents for chat
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose one or more indexed documents. General chat is disabled.
        </p>
      </div>
      <UploadDialog>
        <Button variant="outline" className="gap-2">
          <Upload className="h-4 w-4" /> Upload
        </Button>
      </UploadDialog>
    </div>
  );
}

type DocumentSearchProps = {
  value: string;
  onChange: (value: string) => void;
};

function DocumentSearch({ value, onChange }: Readonly<DocumentSearchProps>) {
  return (
    <div className="relative mb-3">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search indexed documents..."
        className="pl-9"
      />
    </div>
  );
}

type DocumentSelectorContentProps = {
  documents: DocumentItem[];
  isLoading: boolean;
  search: string;
  selectedIds: string[];
  onToggle: (documentId: string) => void;
};

function DocumentSelectorContent({
  documents,
  isLoading,
  search,
  selectedIds,
  onToggle,
}: Readonly<DocumentSelectorContentProps>) {
  if (isLoading) {
    return <DocumentSelectorLoading />;
  }

  if (documents.length === 0) {
    return <DocumentSelectorEmpty search={search} />;
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="divide-y divide-border">
        {documents.map((document) => (
          <DocumentSelectorRow
            key={document.id}
            document={document}
            selected={selectedIds.includes(document.id)}
            onToggle={onToggle}
          />
        ))}
      </div>
    </div>
  );
}

function DocumentSelectorLoading() {
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="space-y-3 p-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    </div>
  );
}

function DocumentSelectorEmpty({ search }: Readonly<{ search: string }>) {
  const emptyTitle = search ? "No matching indexed documents" : "No indexed documents yet";
  const emptyMessage = search
    ? "Try a different file name search."
    : "Upload a document and wait for indexing before starting chat.";

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="p-8 text-center">
        <p className="text-sm font-medium text-foreground">{emptyTitle}</p>
        <p className="mt-1 text-sm text-muted-foreground">{emptyMessage}</p>
      </div>
    </div>
  );
}

type DocumentSelectorRowProps = {
  document: DocumentItem;
  selected: boolean;
  onToggle: (documentId: string) => void;
};

function DocumentSelectorRow({ document, selected, onToggle }: Readonly<DocumentSelectorRowProps>) {
  return (
    <button
      onClick={() => onToggle(document.id)}
      className="flex w-full cursor-pointer items-center gap-3 p-4 text-left transition-colors hover:bg-accent/40"
    >
      <Checkbox
        checked={selected}
        onCheckedChange={() => onToggle(document.id)}
        onClick={(event) => event.stopPropagation()}
      />
      <DocumentFileIcon extension={document.extension} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">{document.originalFileName}</p>
        <p className="text-xs text-muted-foreground">
          {formatBytes(document.sizeBytes)} · {document.chunkCount} chunks
        </p>
      </div>
      <DocumentStatusBadge status={document.status} />
    </button>
  );
}

type DocumentSelectorFooterProps = {
  creating: boolean;
  selectedCount: number;
  totalIndexedDocuments: number;
  onCreate: () => void;
};

function DocumentSelectorFooter({
  creating,
  selectedCount,
  totalIndexedDocuments,
  onCreate,
}: Readonly<DocumentSelectorFooterProps>) {
  const buttonLabel = creating ? "Creating..." : getCreateButtonLabel(selectedCount);

  return (
    <div className="mt-4 flex items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">
        {totalIndexedDocuments.toLocaleString()} indexed documents available
      </p>
      <Button className="gap-2" disabled={selectedCount === 0 || creating} onClick={onCreate}>
        <MessageSquarePlus className="h-4 w-4" />
        {buttonLabel}
      </Button>
    </div>
  );
}

function getCreateButtonLabel(selectedCount: number): string {
  if (selectedCount === 0) {
    return "Chat with selected";
  }

  return `Chat with ${selectedCount}`;
}
