export function DocumentsLoadingState() {
  return (
    <div className="rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground">
      Loading documents...
    </div>
  );
}

export function DocumentsErrorState() {
  return (
    <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-8 text-center text-sm text-destructive">
      Unable to load documents.
    </div>
  );
}
