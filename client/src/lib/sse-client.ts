import { isRecord } from "@/helpers";
import type { ChatStreamEvent } from "@/types/chat.types";

export type SseStreamHandlers = {
  signal: AbortSignal;
  onToken: (content: string) => void;
  onThinking?: (content: string) => void;
  onMetadata?: (metadata: Extract<ChatStreamEvent, { event: "metadata" }>["data"]) => void;
  onError: (message: string) => void;
};

function isChatStreamEvent(value: unknown): value is ChatStreamEvent {
  if (!isRecord(value) || typeof value.event !== "string" || !isRecord(value.data)) {
    return false;
  }

  if (value.event === "token") {
    return typeof value.data.content === "string";
  }

  if (value.event === "thinking") {
    return typeof value.data.content === "string";
  }

  if (value.event === "done") {
    return value.data.message === "Complete";
  }

  if (value.event === "metadata") {
    return (
      typeof value.data.requestId === "string" &&
      Array.isArray(value.data.citations) &&
      (value.data.confidence === "high" ||
        value.data.confidence === "medium" ||
        value.data.confidence === "low") &&
      Array.isArray(value.data.usedChunks)
    );
  }

  if (value.event === "error") {
    return typeof value.data.message === "string";
  }

  return false;
}

function parseSseBlock(block: string): ChatStreamEvent | null {
  const lines = block.split("\n");
  const eventLine = lines.find((line) => line.startsWith("event:"));
  const dataLines = lines.filter((line) => line.startsWith("data:"));

  if (!eventLine || dataLines.length === 0) {
    return null;
  }

  const event = eventLine.replace(/^event:\s*/, "");
  const dataText = dataLines.map((line) => line.replace(/^data:\s*/, "")).join("\n");

  try {
    const parsedData: unknown = JSON.parse(dataText);
    const parsedEvent: unknown = {
      event,
      data: parsedData,
    };

    return isChatStreamEvent(parsedEvent) ? parsedEvent : null;
  } catch {
    return null;
  }
}

export async function processChatSseStream(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  handlers: SseStreamHandlers,
): Promise<void> {
  const decoder = new TextDecoder();
  let buffer = "";

  while (!handlers.signal.aborted) {
    const { value, done } = await reader.read();

    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";

    for (const block of blocks) {
      const parsedEvent = parseSseBlock(block);

      if (!parsedEvent) {
        continue;
      }

      if (parsedEvent.event === "token") {
        handlers.onToken(parsedEvent.data.content);
        continue;
      }

      if (parsedEvent.event === "thinking") {
        handlers.onThinking?.(parsedEvent.data.content);
        continue;
      }

      if (parsedEvent.event === "error") {
        handlers.onError(parsedEvent.data.message);
        return;
      }

      if (parsedEvent.event === "metadata") {
        handlers.onMetadata?.(parsedEvent.data);
        continue;
      }

      if (parsedEvent.event === "done") {
        return;
      }
    }
  }
}
