import { MessageSquarePlus } from "lucide-react";
import { chatPrompts } from "@/constants/chat.constants";

type EmptyChatStateProps = {
  onPrompt: (prompt: string) => void;
};

export function EmptyChatState({ onPrompt }: Readonly<EmptyChatStateProps>) {
  return (
    <div className="flex flex-1 items-center justify-center px-4">
      <div className="w-full max-w-2xl text-center">
        <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-linear-to-br from-primary to-(--primary-glow) text-primary-foreground shadow-(--shadow-elegant)">
          <MessageSquarePlus className="h-6 w-6" />
        </div>
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">
          Ask about the selected documents
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Responses are grounded only in the documents attached to this chat.
        </p>
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          {chatPrompts.map((prompt) => (
            <button
              key={prompt}
              onClick={() => onPrompt(prompt)}
              className="rounded-xl border border-border bg-card p-3 text-left text-sm text-foreground transition-all hover:border-primary/40 hover:bg-accent/40 hover:shadow-sm"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
