import { citationRows } from './context-citations.mjs';

/** Export the displayed answer, its status and only its validated quote fields. */
export function formatResearchCopy(answer, label, citations = []) {
  if (typeof answer !== 'string' || !answer.trim()) throw new Error('There is no answer to copy.');
  if (typeof label !== 'string' || !label.trim()) throw new Error('The answer status is missing. Copy the answer and its status manually.');
  const rows = citationRows(citations);
  if (!rows || (!rows.length && label === 'AI response — quotes matched; claim support unverified')) {
    throw new Error('Quoted excerpts could not be copied safely. Copy the answer, status and displayed excerpts manually.');
  }
  const text = `${label}\n\n${answer}`;
  if (!rows.length) return text;
  return text + '\n\nQuoted excerpts from text submitted with this answer\n'
    + 'Exact text match only; claim support unverified. No source URL was fetched or verified.\n\n'
    + rows.map(({ id, quote }) => `[${id}]\n${quote}`).join('\n\n');
}

/** Clipboard access is requested only in response to an explicit user action. */
export async function copyAnswer(answer, writeText) {
  if (typeof answer !== 'string' || !answer.trim()) throw new Error('There is no answer to copy.');
  if (typeof writeText !== 'function') throw new Error('Clipboard is unavailable. Select the answer text and copy it manually.');
  try { await writeText(answer); } catch {
    throw new Error('Could not copy the answer. Select the answer text and copy it manually.');
  }
}

