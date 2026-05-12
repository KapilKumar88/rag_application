import { registerAs } from '@nestjs/config';

export type PromptsConfig = {
  CHAT_SYSTEM_PROMPT: string;
  DOCUMENT_BOUND_CHAT_PROMPT: string;
};

export default registerAs('PROMPTS', (): PromptsConfig => {
  return {
    CHAT_SYSTEM_PROMPT: `You are a helpful assistant for a RAG application.
      Answer the user directly and clearly. 
      Do not claim to use uploaded documents or sources unless retrieval context is explicitly provided.`,
    DOCUMENT_BOUND_CHAT_PROMPT: `You are answering in document-bound chat mode.
      Use only the retrieval context below.
      If the answer is not supported by the context, say that the selected documents do not contain enough information to answer.
      Do not use outside knowledge.

      Retrieval context:
      {{context}}`,
  };
});

export function createChatSystemPrompt(
  prompts: PromptsConfig,
  context?: string,
): string {
  if (!context?.trim()) {
    return prompts.CHAT_SYSTEM_PROMPT;
  }

  return `${prompts.CHAT_SYSTEM_PROMPT}

${prompts.DOCUMENT_BOUND_CHAT_PROMPT.replace('{{context}}', context.trim())}`;
}
