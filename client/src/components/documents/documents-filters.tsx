import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { DocumentStatus } from "@/types/document.types";

type DocumentsFiltersProps = {
  query: string;
  status: "all" | DocumentStatus;
  onQueryChange: (query: string) => void;
  onStatusChange: (status: "all" | DocumentStatus) => void;
};

export function DocumentsFilters({
  query,
  status,
  onQueryChange,
  onStatusChange,
}: Readonly<DocumentsFiltersProps>) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <div className="relative flex-1 min-w-50">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Search documents..."
          className="pl-8"
        />
      </div>
      <Select
        value={status}
        onValueChange={(value) => onStatusChange(value as "all" | DocumentStatus)}
      >
        <SelectTrigger className="w-42.5">
          <SelectValue placeholder="Filter status" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All statuses</SelectItem>
          <SelectItem value="indexed">Indexed</SelectItem>
          <SelectItem value="processing">Processing</SelectItem>
          <SelectItem value="failed">Failed</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
