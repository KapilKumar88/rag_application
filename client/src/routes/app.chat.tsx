import * as React from "react";
import { Send, Sparkles, Plus, Copy, RotateCcw, FileText, MessageSquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Markdown } from "@/components/chat/markdown";
import { chatService } from "@/services/chat.service";
import type { ChatMessage } from "@/types/chat.types";
import { toast } from "sonner";

const defaultModel = "llama3.1:8b";
const chatPrompts = [
  "Explain retrieval augmented generation in 5 bullets",
  "Draft a short onboarding checklist",
  "Summarize the tradeoffs of local LLMs",
  "Help me design a document Q&A workflow",
];

export default function ChatPage() {
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [input, setInput] = React.useState("");
  const [streaming, setStreaming] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const abortControllerRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, streaming]);

  React.useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const send = async (text?: string) => {
    const content = (text ?? input).trim();
    if (!content || streaming) return;

    abortControllerRef.current?.abort();
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    const timestamp = Date.now();
    const assistantMessageId = `a-${timestamp}`;
    const userMsg: ChatMessage = { id: `u-${timestamp}`, role: "user", content };
    const assistantMsg: ChatMessage = {
      id: assistantMessageId,
      role: "assistant",
      content: "",
    };

    setMessages((currentMessages) => [...currentMessages, userMsg, assistantMsg]);
    setInput("");
    setStreaming(true);

    try {
      await chatService.streamChat({
        payload: {
          message: content,
          model: defaultModel,
        },
        signal: abortController.signal,
        onToken: (token) => {
          setMessages((currentMessages) =>
            currentMessages.map((message) =>
              message.id === assistantMessageId
                ? { ...message, content: `${message.content}${token}` }
                : message,
            ),
          );
        },
        onError: (message) => {
          setMessages((currentMessages) =>
            currentMessages.map((chatMessage) =>
              chatMessage.id === assistantMessageId
                ? { ...chatMessage, content: message }
                : chatMessage,
            ),
          );
          toast.error(message);
        },
      });
    } catch (error) {
      if (abortController.signal.aborted) {
        return;
      }

      const errorMessage =
        error instanceof Error
          ? error.message
          : "Unable to generate a response right now. Please try again soon.";

      setMessages((currentMessages) =>
        currentMessages.map((message) =>
          message.id === assistantMessageId ? { ...message, content: errorMessage } : message,
        ),
      );
      toast.error(errorMessage);
    } finally {
      if (abortControllerRef.current === abortController) {
        abortControllerRef.current = null;
      }

      if (!abortController.signal.aborted) {
        setStreaming(false);
      }
    }
  };

  const startNew = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setMessages([]);
    setStreaming(false);
  };

  const totalTokens = messages.length * 312;
  const isEmpty = messages.length === 0;

  return (
    <div className="flex h-[calc(100vh-3.5rem)] min-h-0 w-full">
      {/* Conversation rail */}
      <aside className="hidden w-72 shrink-0 flex-col border-r border-border bg-sidebar/40 lg:flex">
        <div className="border-b border-border p-3">
          <Button onClick={startNew} variant="outline" className="w-full justify-start gap-2">
            <Plus className="h-4 w-4" /> New chat
          </Button>
        </div>
        <div className="flex-1" />
      </aside>

      {/* Main chat */}
      <div className="flex min-w-0 flex-1 flex-col">
        {isEmpty ? (
          <EmptyState onPrompt={(p) => void send(p)} />
        ) : (
          <div ref={scrollRef} className="flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:py-8">
              <div className="space-y-6">
                {messages.map((m) => (
                  <MessageRow key={m.id} message={m} />
                ))}
                {streaming && messages.at(-1)?.content === "" && <ThinkingRow />}
              </div>
            </div>
          </div>
        )}

        {/* Composer */}
        <div className="border-t border-border bg-background/80 p-3 backdrop-blur sm:p-4">
          <div className="mx-auto w-full max-w-3xl">
            {!isEmpty && messages.length < 6 && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {chatPrompts.slice(0, 3).map((p) => (
                  <button
                    key={p}
                    disabled={streaming}
                    onClick={() => void send(p)}
                    className="rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50"
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}
            <div className="rounded-2xl border border-border bg-card p-2 shadow-sm focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15">
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                placeholder="Ask the local model anything..."
                className="min-h-[44px] resize-none border-0 bg-transparent px-2 py-2 text-sm shadow-none focus-visible:ring-0"
                rows={1}
                disabled={streaming}
              />
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Sparkles className="h-3 w-3" />
                  {defaultModel} · Estimated tokens: {totalTokens.toLocaleString()}
                </div>
                <Button
                  size="sm"
                  onClick={() => void send()}
                  disabled={!input.trim() || streaming}
                  className="gap-1.5"
                >
                  <Send className="h-3.5 w-3.5" /> Send
                </Button>
              </div>
            </div>
            <p className="mt-2 text-center text-[11px] text-muted-foreground">
              Responses come from the configured local model. Always verify important info.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function MessageRow({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";
  return (
    <div className={`group flex gap-3 ${isUser ? "flex-row-reverse" : ""}`}>
      <Avatar className="h-8 w-8 shrink-0">
        <AvatarFallback
          className={
            isUser
              ? "bg-primary text-primary-foreground text-xs"
              : "bg-accent text-accent-foreground text-xs"
          }
        >
          {isUser ? "AL" : <Sparkles className="h-4 w-4" />}
        </AvatarFallback>
      </Avatar>
      <div
        className={`max-w-[85%] space-y-2 ${isUser ? "items-end" : "items-start"} flex flex-col`}
      >
        <div
          className={`rounded-2xl px-4 py-2.5 text-sm ${
            isUser
              ? "bg-primary text-primary-foreground"
              : "border border-border bg-card text-card-foreground"
          }`}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap">{message.content}</p>
          ) : (
            <Markdown>{message.content || " "}</Markdown>
          )}
        </div>
        {message.sources && message.sources.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Sources:</span>
            {message.sources.map((s) => (
              <Badge key={s} variant="secondary" className="gap-1 font-normal">
                <FileText className="h-3 w-3" />
                {s}
              </Badge>
            ))}
          </div>
        )}
        {!isUser && (
          <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
            <Button
              size="sm"
              variant="ghost"
              className="h-7 gap-1 px-2 text-xs text-muted-foreground"
              onClick={() => {
                void navigator.clipboard.writeText(message.content);
                toast.success("Copied to clipboard");
              }}
            >
              <Copy className="h-3 w-3" /> Copy
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 gap-1 px-2 text-xs text-muted-foreground"
              disabled
              title="Regenerate will be available after chat history is persisted"
            >
              <RotateCcw className="h-3 w-3" /> Regenerate
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function ThinkingRow() {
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

function EmptyState({ onPrompt }: Readonly<{ onPrompt: (p: string) => void }>) {
  return (
    <div className="flex flex-1 items-center justify-center px-4">
      <div className="w-full max-w-2xl text-center">
        <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-primary to-[var(--primary-glow)] text-primary-foreground shadow-[var(--shadow-elegant)]">
          <MessageSquarePlus className="h-6 w-6" />
        </div>
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">
          Start a new conversation
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Start with a direct question to the configured local model.
        </p>
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          {chatPrompts.map((p) => (
            <button
              key={p}
              onClick={() => onPrompt(p)}
              className="rounded-xl border border-border bg-card p-3 text-left text-sm text-foreground transition-all hover:border-primary/40 hover:bg-accent/40 hover:shadow-sm"
            >
              {p}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
