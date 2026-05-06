import { FileText, Upload } from "lucide-react";
import { UploadDialog } from "@/components/app/upload-dialog";
import { Button } from "@/components/ui/button";

export function DocumentsEmptyState() {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card/40 p-12 text-center">
      <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-accent text-accent-foreground">
        <FileText className="h-5 w-5" />
      </div>
      <h3 className="text-base font-semibold text-foreground">No documents yet</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
        Upload PDFs, Word docs, spreadsheets or markdown — your assistant will index them
        automatically.
      </p>
      <UploadDialog>
        <Button className="mt-5 gap-1.5">
          <Upload className="h-4 w-4" /> Upload your first document
        </Button>
      </UploadDialog>
    </div>
  );
}
