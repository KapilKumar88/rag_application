import { registerAs } from '@nestjs/config';

import { getValidatedEnv } from './validate-env';

export enum LlmProvider {
  OLLAMA = 'ollama',
  OPENAI = 'openai',
  HUGGINGFACE = 'huggingface',
}

export type LlmConfig = {
  LLM_PROVIDER: LlmProvider;
  OLLAMA_BASE_URL: string;
  OLLAMA_CHAT_MODEL: string;
  OLLAMA_EMBEDDING_MODEL: string;
  OLLAMA_REQUEST_TIMEOUT_MS: number;
  CHAT_SHOW_THINKING: boolean;
  LLM_TEMPERATURE: number;
};

export default registerAs('LLM', (): LlmConfig => {
  const env = getValidatedEnv();

  return {
    LLM_PROVIDER: env.LLM_PROVIDER,
    OLLAMA_BASE_URL: env.OLLAMA_BASE_URL,
    OLLAMA_CHAT_MODEL: env.OLLAMA_CHAT_MODEL,
    OLLAMA_EMBEDDING_MODEL: env.OLLAMA_EMBEDDING_MODEL,
    OLLAMA_REQUEST_TIMEOUT_MS: env.OLLAMA_REQUEST_TIMEOUT_MS,
    CHAT_SHOW_THINKING: env.CHAT_SHOW_THINKING,

    LLM_TEMPERATURE: 0.2,
  };
});
