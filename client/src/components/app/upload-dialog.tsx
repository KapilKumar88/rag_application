import * as React from "react";
import { Upload, FileText, X, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useUploadDocumentMutation } from "@/hooks/api-hooks/documents/use-document-mutations";
import { toast } from "sonner";
import { formatBytes } from "@/helpers";
import fileUploadConfig from "@/config/file-upload.config";

type PendingStatus = "uploading" | "done" | "failed";

type Pending = {
  id: string;
  name: string;
  size: string;
  progress: number;
  status: PendingStatus;
  errorMessage?: string;
};

const acceptedExtensions = fileUploadConfig.ALLOWED_FILE_TYPES.map((ext) =>
  ext?.toLowerCase()?.trim(),
);

export function UploadDialog({ children }: Readonly<{ children: React.ReactNode }>) {
  const [open, setOpen] = React.useState(false);
  const [files, setFiles] = React.useState<Pending[]>([]);
  const [dragOver, setDragOver] = React.useState(false);
  const uploadMutation = useUploadDocumentMutation();

  const handleFiles = (list: FileList | null) => {
    if (!list?.length) return;
    const maxBytes = fileUploadConfig.DOCUMENT_MAX_UPLOAD_MB * 1024 * 1024;

    Array.from(list).forEach((file, index) => {
      const id = `${Date.now()}-${index}`;
      const pending: Pending = {
        id,
        name: file.name,
        size: formatBytes(file.size),
        progress: 0,
        status: "uploading",
      };

      setFiles((prev) => [...prev, pending]);

      if (file.size > maxBytes) {
        markFailed(id, `File must be ${fileUploadConfig.DOCUMENT_MAX_UPLOAD_MB} MB or smaller.`);
        return;
      }

      if (!isAcceptedFile(file.name)) {
        markFailed(id, "File type is not supported.");
        return;
      }

      void uploadFile(id, file);
    });
  };

  const uploadFile = async (id: string, file: File) => {
    setFiles((prev) => prev.map((item) => (item.id === id ? { ...item, progress: 35 } : item)));

    try {
      await uploadMutation.mutateAsync(file);
      setFiles((prev) =>
        prev.map((item) => (item.id === id ? { ...item, progress: 100, status: "done" } : item)),
      );
      toast.success("Document uploaded", { description: "Indexing has started." });
    } catch (error) {
      markFailed(id, error instanceof Error ? error.message : "Document upload failed.");
    }
  };

  const markFailed = (id: string, errorMessage: string) => {
    setFiles((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, progress: 100, status: "failed", errorMessage } : item,
      ),
    );
    toast.error("Document upload failed", { description: errorMessage });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload documents</DialogTitle>
          <DialogDescription>
            {fileUploadConfig.ALLOWED_FILE_TYPES.map((ext) => ext.toUpperCase()).join(", ")} — up to{" "}
            {fileUploadConfig.DOCUMENT_MAX_UPLOAD_MB} MB each.
          </DialogDescription>
        </DialogHeader>
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
            dragOver
              ? "border-primary bg-accent/40"
              : "border-border hover:border-primary/60 hover:bg-muted/40"
          }`}
        >
          <span className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-accent text-accent-foreground">
            <Upload className="h-5 w-5" />
          </span>
          <span className="text-sm font-medium text-foreground">
            Drag & drop files, or <span className="text-primary">browse</span>
          </span>
          <span className="mt-1 text-xs text-muted-foreground">
            {fileUploadConfig.ALLOWED_FILE_TYPES.map((ext) => ext.toUpperCase()).join(", ")}
          </span>
          <input
            type="file"
            multiple
            className="hidden"
            accept=".pdf,.docx,.txt,.csv,.md"
            onChange={(e) => handleFiles(e.target.files)}
          />
        </label>

        {files.length > 0 && (
          <div className="mt-2 max-h-56 space-y-2 overflow-y-auto">
            {files.map((f) => (
              <div key={f.id} className="rounded-lg border border-border bg-card p-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <span className="flex-1 truncate text-sm">{f.name}</span>
                  <span className="text-xs text-muted-foreground">{f.size}</span>
                  <UploadFileStatusAction
                    file={f}
                    isUploading={uploadMutation.isPending}
                    onRemove={() => setFiles((prev) => prev.filter((x) => x.id !== f.id))}
                  />
                </div>
                <Progress value={f.progress} className="mt-2 h-1.5" />
                {f.errorMessage && (
                  <p className="mt-1 text-xs text-destructive">{f.errorMessage}</p>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function UploadFileStatusAction({
  file,
  isUploading,
  onRemove,
}: Readonly<{
  file: Pending;
  isUploading: boolean;
  onRemove: () => void;
}>) {
  if (file.status === "done") {
    return <CheckCircle2 className="h-4 w-4 text-success" />;
  }

  if (file.status === "failed") {
    return <XCircle className="h-4 w-4 text-destructive" />;
  }

  if (isUploading) {
    return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />;
  }

  return (
    <button onClick={onRemove} className="text-muted-foreground hover:text-foreground">
      <X className="h-4 w-4" />
    </button>
  );
}

function isAcceptedFile(fileName: string) {
  return acceptedExtensions.some((extension) => fileName.toLowerCase().endsWith(extension));
}
