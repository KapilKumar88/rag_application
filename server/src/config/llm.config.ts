import { registerAs } from '@nestjs/config';

import { getValidatedEnv } from './validate-env';

export enum LlmProvider {
  OLLAMA = 'ollama',
  OPENAI = 'openai',
  HUGGINGFACE = 'huggingface',
}

export type LlmConfig = {
  LLM_PROVIDER: LlmProvider;
  LLM_TEMPERATURE: number;
  CHAT_SHOW_THINKING: boolean;

  OPENAI_API_KEY?: string;
  OPENAI_BASE_URL: string;
  OPENAI_REQUEST_TIMEOUT_MS: number;

  HUGGINGFACE_API_KEY?: string;
  HUGGINGFACE_ENDPOINT_URL?: string;
  HUGGINGFACE_INFERENCE_PROVIDER: string;
  HUGGINGFACE_REQUEST_TIMEOUT_MS: number;

  OLLAMA_API_KEY?: string;
  OLLAMA_BASE_URL: string;
  OLLAMA_REQUEST_TIMEOUT_MS: number;

  OLLAMA_CHAT_MODEL: string;
  OPEN_AI_CHAT_MODEL: string;
  HUGGINGFACE_CHAT_MODEL: string;
};

export default registerAs('LLM', (): LlmConfig => {
  const env = getValidatedEnv();

  return {
    LLM_PROVIDER: env.LLM_PROVIDER as LlmProvider,
    LLM_TEMPERATURE: 0.2,
    CHAT_SHOW_THINKING: env.CHAT_SHOW_THINKING,

    // openAi
    OPENAI_API_KEY: env.OPENAI_API_KEY,
    OPENAI_BASE_URL: env.OPENAI_BASE_URL,
    OPENAI_REQUEST_TIMEOUT_MS: env.OPENAI_REQUEST_TIMEOUT_MS,

    // hugging face
    HUGGINGFACE_API_KEY: env.HUGGINGFACE_API_KEY,
    HUGGINGFACE_ENDPOINT_URL: env.HUGGINGFACE_ENDPOINT_URL,
    HUGGINGFACE_INFERENCE_PROVIDER: env.HUGGINGFACE_INFERENCE_PROVIDER,
    HUGGINGFACE_REQUEST_TIMEOUT_MS: env.HUGGINGFACE_REQUEST_TIMEOUT_MS,

    // ollama
    OLLAMA_BASE_URL: env.OLLAMA_BASE_URL,
    OLLAMA_API_KEY: env.OLLAMA_API_KEY,
    OLLAMA_REQUEST_TIMEOUT_MS: env.OLLAMA_REQUEST_TIMEOUT_MS,

    //CHAT models
    OLLAMA_CHAT_MODEL: env.OLLAMA_CHAT_MODEL ?? '',
    OPEN_AI_CHAT_MODEL: env.OPENAI_CHAT_MODEL ?? '',
    HUGGINGFACE_CHAT_MODEL: env.HUGGINGFACE_CHAT_MODEL ?? '',
  };
});
