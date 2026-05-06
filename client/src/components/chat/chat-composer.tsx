import { Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { chatPrompts, defaultChatModel } from "@/constants/chat.constants";

type ChatComposerProps = {
  disabled?: boolean;
  input: string;
  isEmpty: boolean;
  messageCount: number;
  streaming: boolean;
  totalTokens: number;
  onInputChange: (value: string) => void;
  onSend: () => void;
  onPrompt: (prompt: string) => void;
};

export function ChatComposer({
  disabled = false,
  input,
  isEmpty,
  messageCount,
  streaming,
  totalTokens,
  onInputChange,
  onSend,
  onPrompt,
}: Readonly<ChatComposerProps>) {
  return (
    <div className="border-t border-border bg-background/80 p-3 backdrop-blur sm:p-4">
      <div className="mx-auto w-full max-w-3xl">
        {!isEmpty && messageCount < 6 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {chatPrompts.slice(0, 3).map((prompt) => (
              <button
                key={prompt}
                disabled={streaming || disabled}
                onClick={() => onPrompt(prompt)}
                className="rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}
        <div className="rounded-2xl border border-border bg-card p-2 shadow-sm focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15">
          <Textarea
            value={input}
            onChange={(event) => onInputChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                onSend();
              }
            }}
            placeholder="Ask about the selected documents..."
            className="min-h-11 resize-none border-0 bg-transparent px-2 py-2 text-sm shadow-none focus-visible:ring-0"
            rows={1}
            disabled={streaming || disabled}
          />
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Sparkles className="h-3 w-3" />
              {defaultChatModel} · Estimated tokens: {totalTokens.toLocaleString()}
            </div>
            <Button
              size="sm"
              onClick={onSend}
              disabled={!input.trim() || streaming || disabled}
              className="gap-1.5"
            >
              <Send className="h-3.5 w-3.5" /> Send
            </Button>
          </div>
        </div>
        <p className="mt-2 text-center text-[11px] text-muted-foreground">
          Responses use only the documents attached to this chat.
        </p>
      </div>
    </div>
  );
}
