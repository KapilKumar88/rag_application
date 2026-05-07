import { Eye, MoreHorizontal, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DocumentFileIcon } from "./document-file-icon";
import { DocumentStatusBadge } from "./document-status-badge";

import type { DocumentItem } from "@/types/document.types";
import { formatBytes, formatDate } from "@/helpers";

type DocumentsTableProps = {
  documents: DocumentItem[];
  selectedDocumentIds?: string[];
  onSelectionChange?: (documentIds: string[]) => void;
  onDelete: (documentId: string) => void;
  onReindex: (documentId: string) => void;
};

export function DocumentsTable({
  documents,
  selectedDocumentIds = [],
  onSelectionChange,
  onDelete,
  onReindex,
}: Readonly<DocumentsTableProps>) {
  const toggleSelection = (document: DocumentItem) => {
    if (!onSelectionChange || document.status !== "indexed") {
      return;
    }

    if (selectedDocumentIds.includes(document.id)) {
      onSelectionChange(selectedDocumentIds.filter((id) => id !== document.id));
      return;
    }

    onSelectionChange([...selectedDocumentIds, document.id]);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            {onSelectionChange && <TableHead className="w-10" />}
            <TableHead>Name</TableHead>
            <TableHead className="hidden sm:table-cell">Status</TableHead>
            <TableHead className="hidden md:table-cell">Chunks</TableHead>
            <TableHead className="hidden md:table-cell">Vectors</TableHead>
            <TableHead className="hidden xl:table-cell">Tables</TableHead>
            <TableHead className="hidden lg:table-cell">Size</TableHead>
            <TableHead className="hidden lg:table-cell">Uploaded</TableHead>
            <TableHead className="w-12" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {documents.map((document) => (
            <TableRow key={document.id}>
              {onSelectionChange && (
                <TableCell>
                  <Checkbox
                    checked={selectedDocumentIds.includes(document.id)}
                    disabled={document.status !== "indexed"}
                    onCheckedChange={() => toggleSelection(document)}
                    aria-label={`Select ${document.originalFileName}`}
                  />
                </TableCell>
              )}
              <TableCell>
                <div className="flex items-center gap-3">
                  <DocumentFileIcon extension={document.extension} />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-foreground">
                      {document.originalFileName}
                    </div>
                    <div className="text-xs text-muted-foreground sm:hidden">
                      <DocumentStatusBadge status={document.status} /> ·{" "}
                      {formatBytes(document.sizeBytes)}
                    </div>
                  </div>
                </div>
              </TableCell>
              <TableCell className="hidden sm:table-cell">
                <DocumentStatusBadge status={document.status} />
              </TableCell>
              <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                {document.chunkCount || "—"}
              </TableCell>
              <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                {document.vectorCount ? document.vectorCount.toLocaleString() : "—"}
              </TableCell>
              <TableCell className="hidden xl:table-cell text-sm text-muted-foreground">
                {document.tableCount ? document.tableCount.toLocaleString() : "—"}
              </TableCell>
              <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                {formatBytes(document.sizeBytes)}
              </TableCell>
              <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                {formatDate(document.createdAt)}
              </TableCell>
              <TableCell>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => toast.info(`Viewing ${document.originalFileName}`)}
                    >
                      <Eye className="mr-2 h-4 w-4" /> View
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onReindex(document.id)}>
                      <RefreshCw className="mr-2 h-4 w-4" /> Re-index
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-destructive"
                      onClick={() => onDelete(document.id)}
                    >
                      <Trash2 className="mr-2 h-4 w-4" /> Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
