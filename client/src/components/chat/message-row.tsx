import {
  Brain,
  Copy,
  FileText,
  MinusCircle,
  RotateCcw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/chat/markdown";
import { useRagFeedbackMutation } from "@/hooks/api-hooks/chat/use-rag-feedback-mutation";

import type { ChatMessage, ConfidenceLevel, RagFeedbackPayload } from "@/types/chat.types";

type MessageRowProps = {
  message: ChatMessage;
};

function getConfidenceLabel(confidence: ConfidenceLevel): string {
  if (confidence === "high") {
    return "High confidence";
  }

  if (confidence === "medium") {
    return "Medium confidence";
  }

  return "Low confidence";
}

function getConfidenceClassName(confidence: ConfidenceLevel): string {
  if (confidence === "high") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }

  if (confidence === "medium") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }

  return "border-destructive/30 bg-destructive/10 text-destructive";
}

function formatCitationLabel(citation: NonNullable<ChatMessage["citations"]>[number]): string {
  const parts = citation.sourceId ? [citation.sourceId, citation.fileName] : [citation.fileName];

  if (citation.pageNumber) {
    parts.push(`page ${citation.pageNumber}`);
  }

  if (citation.sectionTitle) {
    parts.push(citation.sectionTitle);
  }

  return parts.join(" · ");
}

export function MessageRow({ message }: Readonly<MessageRowProps>) {
  const isUser = message.role === "user";
  const feedbackMutation = useRagFeedbackMutation();
  const citations = message.citations ?? [];
  const confidence = message.confidence;

  const submitFeedback = (feedback: RagFeedbackPayload["feedback"]) => {
    if (!message.requestId) {
      return;
    }

    feedbackMutation.mutate(
      {
        requestId: message.requestId,
        feedback,
      },
      {
        onSuccess: () => toast.success("Feedback saved"),
        onError: (error) =>
          toast.error(error instanceof Error ? error.message : "Unable to save feedback"),
      },
    );
  };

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
          {!isUser && message.thinking && message.thinking.length > 0 && (
            <div className="mb-3 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
              <div className="mb-2 flex items-center gap-1.5 font-medium text-foreground">
                <Brain className="h-3.5 w-3.5" />
                Thinking
              </div>
              <ol className="space-y-1">
                {message.thinking.map((item, index) => (
                  <li key={`${item}-${index}`}>{item}</li>
                ))}
              </ol>
            </div>
          )}
          {isUser ? (
            <p className="whitespace-pre-wrap">{message.content}</p>
          ) : (
            <Markdown>{message.content || " "}</Markdown>
          )}
        </div>
        {!isUser && confidence && (
          <Badge variant="outline" className={getConfidenceClassName(confidence)}>
            {getConfidenceLabel(confidence)}
          </Badge>
        )}
        {!isUser && citations.length > 0 && (
          <div className="grid w-full gap-2">
            {citations.map((citation) => (
              <div
                key={`${citation.documentId}-${citation.chunkId}`}
                className="rounded-lg border border-border bg-muted/30 p-2 text-xs text-muted-foreground"
              >
                <div className="flex items-center gap-1.5 font-medium text-foreground">
                  <FileText className="h-3.5 w-3.5" />
                  <span>{formatCitationLabel(citation)}</span>
                </div>
                {citation.quote && (
                  <p className="mt-1 line-clamp-2 text-muted-foreground">{citation.quote}</p>
                )}
              </div>
            ))}
          </div>
        )}
        {message.sources && message.sources.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Sources:</span>
            {message.sources.map((source) => (
              <Badge key={source} variant="secondary" className="gap-1 font-normal">
                <FileText className="h-3 w-3" />
                {source}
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
            {message.requestId && (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1 px-2 text-xs text-muted-foreground"
                  disabled={feedbackMutation.isPending}
                  onClick={() => submitFeedback("positive")}
                >
                  <ThumbsUp className="h-3 w-3" /> Good
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1 px-2 text-xs text-muted-foreground"
                  disabled={feedbackMutation.isPending}
                  onClick={() => submitFeedback("neutral")}
                >
                  <MinusCircle className="h-3 w-3" /> Neutral
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1 px-2 text-xs text-muted-foreground"
                  disabled={feedbackMutation.isPending}
                  onClick={() => submitFeedback("negative")}
                >
                  <ThumbsDown className="h-3 w-3" /> Poor
                </Button>
              </>
            )}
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
