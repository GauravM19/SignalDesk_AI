/** Clipboard access is requested only in response to an explicit user action. */
export async function copyAnswer(answer, writeText) {
  if (typeof answer !== 'string' || !answer.trim()) throw new Error('There is no answer to copy.');
  if (typeof writeText !== 'function') throw new Error('Clipboard is unavailable. Select the answer text and copy it manually.');
  try { await writeText(answer); } catch {
    throw new Error('Could not copy the answer. Select the answer text and copy it manually.');
  }
}
