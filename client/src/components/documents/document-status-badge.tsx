import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";

import type { DocumentStatus } from "@/types/document.types";

type DocumentStatusBadgeProps = {
  status: DocumentStatus;
};

export function DocumentStatusBadge({ status }: Readonly<DocumentStatusBadgeProps>) {
  if (status === "indexed") {
    return (
      <Badge variant="outline" className="gap-1 border-success/30 bg-success/10 text-success">
        <CheckCircle2 className="h-3 w-3" /> Indexed
      </Badge>
    );
  }

  if (status === "processing") {
    return (
      <Badge
        variant="outline"
        className="gap-1 border-warning/30 bg-warning/10 text-warning-foreground"
      >
        <Loader2 className="h-3 w-3 animate-spin" /> Processing
      </Badge>
    );
  }

  return (
    <Badge
      variant="outline"
      className="gap-1 border-destructive/30 bg-destructive/10 text-destructive"
    >
      <XCircle className="h-3 w-3" /> Failed
    </Badge>
  );
}
