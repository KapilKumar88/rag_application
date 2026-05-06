import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { DocumentFileIcon } from "@/components/documents/document-file-icon";
import { DocumentStatusBadge } from "@/components/documents/document-status-badge";
import { formatBytes, formatDate } from "@/helpers";

import type { DocumentItem } from "@/types/document.types";

type ChatDocumentsSheetProps = {
  documents: DocumentItem[];
};

export function ChatDocumentsSheet({ documents }: Readonly<ChatDocumentsSheetProps>) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <FileText className="h-4 w-4" />
          Documents
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Chat documents</SheetTitle>
          <SheetDescription>
            These documents are the only sources used in this conversation.
          </SheetDescription>
        </SheetHeader>
        <div className="mt-6 space-y-3">
          {documents.map((document) => (
            <div key={document.id} className="rounded-lg border border-border p-3">
              <div className="flex items-start gap-3">
                <DocumentFileIcon extension={document.extension} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {document.originalFileName}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <DocumentStatusBadge status={document.status} />
                    <span>{formatBytes(document.sizeBytes)}</span>
                    <span>{document.chunkCount} chunks</span>
                    <span>{formatDate(document.createdAt)}</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
