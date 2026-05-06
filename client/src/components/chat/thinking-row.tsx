import { Sparkles } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export function ThinkingRow() {
  return (
    <div className="flex gap-3">
      <Avatar className="h-8 w-8 shrink-0">
        <AvatarFallback className="bg-accent text-accent-foreground text-xs">
          <Sparkles className="h-4 w-4" />
        </AvatarFallback>
      </Avatar>
      <div className="flex items-center gap-1.5 rounded-2xl border border-border bg-card px-4 py-3">
        <span
          className="thinking-dot h-1.5 w-1.5 rounded-full bg-muted-foreground"
          style={{ animationDelay: "0s" }}
        />
        <span
          className="thinking-dot h-1.5 w-1.5 rounded-full bg-muted-foreground"
          style={{ animationDelay: "0.15s" }}
        />
        <span
          className="thinking-dot h-1.5 w-1.5 rounded-full bg-muted-foreground"
          style={{ animationDelay: "0.3s" }}
        />
      </div>
    </div>
  );
}
