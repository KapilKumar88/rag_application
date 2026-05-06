import { Upload } from "lucide-react";
import { UploadDialog } from "@/components/app/upload-dialog";
import { Button } from "@/components/ui/button";

type DocumentsHeaderProps = {
  totalDocuments: number;
  totalVectors: number;
};

export function DocumentsHeader({ totalDocuments, totalVectors }: Readonly<DocumentsHeaderProps>) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-foreground">Your documents</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {totalDocuments} files · {totalVectors.toLocaleString()} vectors indexed
        </p>
      </div>
      <UploadDialog>
        <Button className="gap-1.5">
          <Upload className="h-4 w-4" /> Upload documents
        </Button>
      </UploadDialog>
    </div>
  );
}
