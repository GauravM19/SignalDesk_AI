import { ChatOpenAI } from '@langchain/openai';
import { createGeminiResearchModel } from './gemini.js';

type Environment = Record<string, string | undefined>;
export type ProviderConfig = { provider: 'demo' } | {
  provider: 'openai' | 'gemini'; apiKey: string; model: string; baseURL: string;
};

/** Explicit provider selection prevents credentials being sent to the wrong host. */
export function readProviderConfig(env: Environment): ProviderConfig {
  const selected = env.AI_PROVIDER?.trim().toLowerCase();
  // Backwards-compatible with the original OPENAI_API_KEY-only setup.
  const provider = selected || (env.OPENAI_API_KEY?.trim() ? 'openai' : 'demo');
  if (provider === 'demo') return { provider };
  if (provider !== 'openai' && provider !== 'gemini') {
    throw new Error('AI_PROVIDER must be demo, openai or gemini.');
  }
  const apiKey = (provider === 'openai' ? env.OPENAI_API_KEY : env.GEMINI_API_KEY)?.trim();
  const model = (provider === 'openai' ? env.OPENAI_MODEL || 'gpt-4o-mini' : env.GEMINI_MODEL)?.trim();
  if (!apiKey) throw new Error(`The selected ${provider} provider requires its server-side API key.`);
  if (!model || model.length > 120 || !/^[a-zA-Z0-9._:/-]+$/.test(model)) {
    throw new Error('The selected provider requires a valid model ID; set GEMINI_MODEL or OPENAI_MODEL.');
  }
  if (provider === 'gemini' && !/^[a-zA-Z0-9._-]+$/.test(model)) {
    throw new Error('GEMINI_MODEL must be a bare model ID, not a URL or models/ path.');
  }
  return {
    provider, apiKey, model,
    baseURL: provider === 'gemini'
      ? 'https://generativelanguage.googleapis.com/v1beta'
      : 'https://api.openai.com/v1'
  };
}

export function createResearchModel(config: Exclude<ProviderConfig, { provider: 'demo' }>) {
  if (config.provider === 'gemini') return createGeminiResearchModel(config);
  return new ChatOpenAI({
    apiKey: config.apiKey,
    model: config.model,
    configuration: { baseURL: config.baseURL },
    temperature: 0.1,
    timeout: 15000,
    maxRetries: 1,
    maxTokens: 1024
  });
}

