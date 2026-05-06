import { FileCode, FileSpreadsheet, FileText, type LucideIcon } from "lucide-react";

import type { DocumentItem } from "@/types/document.types";

type DocumentFileIconProps = {
  extension: DocumentItem["extension"];
};

export function DocumentFileIcon({ extension }: Readonly<DocumentFileIconProps>) {
  const normalizedExtension = extension.replace(".", "");
  const Icon = getDocumentFileIcon(normalizedExtension);
  const tone = getDocumentFileIconTone(normalizedExtension);

  return (
    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${tone}`}>
      <Icon className="h-4 w-4" />
    </span>
  );
}

function getDocumentFileIcon(extension: string): LucideIcon {
  if (extension === "csv") {
    return FileSpreadsheet;
  }

  if (extension === "md") {
    return FileCode;
  }

  return FileText;
}

function getDocumentFileIconTone(extension: string): string {
  if (extension === "pdf") {
    return "bg-red-500/10 text-red-600 dark:text-red-400";
  }

  if (extension === "docx") {
    return "bg-blue-500/10 text-blue-600 dark:text-blue-400";
  }

  if (extension === "csv") {
    return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400";
  }

  return "bg-muted text-muted-foreground";
}
