import { registerAs } from '@nestjs/config';

export type PromptsConfig = {
  CHAT_SYSTEM_PROMPT: string;
};

export default registerAs('PROMPTS', (): PromptsConfig => {
  return {
    CHAT_SYSTEM_PROMPT: `You are a helpful assistant for a RAG application.
      Answer the user directly and clearly. 
      Do not claim to use uploaded documents or sources unless retrieval context is explicitly provided.`,
  };
});
