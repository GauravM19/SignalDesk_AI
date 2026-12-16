import { createElement } from 'react';
import { readTokenUsage } from '../lib/token-usage.mjs';

export function ResearchUsage({ usage }) {
  const counts = readTokenUsage(usage);
  if (!counts) return createElement('p', { className: 'field-help' },
    'Token usage is unavailable for this answer; missing counts do not mean zero usage.');
  const format = value => value.toLocaleString('en-GB');
  return createElement('div', { className: 'research-usage' },
    createElement('p', { className: 'field-help' },
      `Provider-reported tokens — input: ${format(counts.inputTokens)}; output: ${format(counts.outputTokens)}; total: ${format(counts.totalTokens)}.`),
    createElement('p', { className: 'field-help' },
      'Counts describe this completed response, not your remaining quota or bill. Provider definitions differ; total may include thinking or other tokens not shown as output.'));
}
