import { Button } from "../ui/button";

export default function ChatErrorState({ onNewChat }: Readonly<{ onNewChat: () => void }>) {
  return (
    <div className="flex flex-1 items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h2 className="text-lg font-semibold text-foreground">Chat not found</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          This conversation may have been deleted or is no longer available.
        </p>
        <Button className="mt-4" onClick={onNewChat}>
          Start new chat
        </Button>
      </div>
    </div>
  );
}
