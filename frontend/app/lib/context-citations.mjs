const validShape = value => value && typeof value === 'object' && /^P(?:[1-9]|10)$/.test(value.id)
  && typeof value.quote === 'string' && value.quote.length <= 400 && value.quote.trim().length >= 12;
export function citationRows(value) {
  if (!Array.isArray(value) || value.length > 3 || value.some(row => !validShape(row))
    || new Set(value.map(row => row.id)).size !== value.length) return null;
  return value.map(({ id, quote }) => ({ id, quote }));
}
/** Independently check the returned passage ID and exact quote against this request's text. */
export function readContextCitations(value, context) {
  const rows = citationRows(value);
  if (!rows || typeof context !== 'string') return null;
  const characters = Array.from(context.trim());
  return rows.every(row => {
    const start = (Number(row.id.slice(1)) - 1) * 1200;
    return characters.slice(start, start + 1200).join('').includes(row.quote);
  }) ? rows : null;
}
