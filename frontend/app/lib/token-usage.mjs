/** Display provider counts only; do not coerce strings or invent missing totals. */
export function readTokenUsage(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || value.source !== 'provider') return null;
  const { inputTokens, outputTokens, totalTokens } = value;
  if (![inputTokens, outputTokens, totalTokens].every(count => Number.isSafeInteger(count) && count >= 0)
    || inputTokens + outputTokens > totalTokens) return null;
  return { source: 'provider', inputTokens, outputTokens, totalTokens };
}
