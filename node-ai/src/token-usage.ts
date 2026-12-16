export type TokenUsage = {
  source: 'provider'; inputTokens: number; outputTokens: number; totalTokens: number;
};

const record = (value: unknown): Record<string, unknown> | undefined =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : undefined;

/** Missing or malformed metadata is unknown, never an estimated/default zero. */
export function tokenUsageFromCounts(input: unknown, output: unknown, total: unknown): TokenUsage | undefined {
  if (![input, output, total].every(value => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0)) return;
  const inputTokens = input as number, outputTokens = output as number, totalTokens = total as number;
  if (inputTokens + outputTokens > totalTokens) return;
  return { source: 'provider', inputTokens, outputTokens, totalTokens };
}

export function geminiTokenUsage(value: unknown): TokenUsage | undefined {
  const usage = record(value);
  return usage && tokenUsageFromCounts(usage.promptTokenCount, usage.candidatesTokenCount, usage.totalTokenCount);
}

/** Project only reviewed counts; never return model text, headers or arbitrary metadata. */
export function researchTokenUsage(message: unknown, provider: string): TokenUsage | undefined {
  const response = record(message);
  if (provider === 'gemini') {
    const usage = record(record(response?.response_metadata)?.signaldeskTokenUsage);
    return usage && usage.source === 'provider'
      ? tokenUsageFromCounts(usage.inputTokens, usage.outputTokens, usage.totalTokens) : undefined;
  }
  if (provider === 'openai') {
    const usage = record(response?.usage_metadata);
    return usage && tokenUsageFromCounts(usage.input_tokens, usage.output_tokens, usage.total_tokens);
  }
}
