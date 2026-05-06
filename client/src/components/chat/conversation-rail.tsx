import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

type ConversationRailProps = {
  onNewChat: () => void;
};

export function ConversationRail({ onNewChat }: Readonly<ConversationRailProps>) {
  return (
    <aside className="hidden w-72 shrink-0 flex-col border-r border-border bg-sidebar/40 lg:flex">
      <div className="border-b border-border p-3">
        <Button onClick={onNewChat} variant="outline" className="w-full justify-start gap-2">
          <Plus className="h-4 w-4" /> New chat
        </Button>
      </div>
      <div className="flex-1" />
    </aside>
  );
}
