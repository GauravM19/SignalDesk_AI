export type TokenUsage = { source: 'provider'; inputTokens: number; outputTokens: number; totalTokens: number };
export function readTokenUsage(value: unknown): TokenUsage | null;
