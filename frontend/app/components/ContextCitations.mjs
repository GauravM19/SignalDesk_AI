import { createElement as h } from 'react';
import { citationRows } from '../lib/context-citations.mjs';
export function ContextCitations({ citations }) {
  const rows = citationRows(citations);
  if (!rows?.length) return null;
  return h('section', { className: 'context-citations', 'aria-label': 'Verbatim excerpts from pasted context' },
    h('h3', null, 'Quoted passages'),
    h('p', null, 'These excerpts matched the text submitted for this answer. This does not verify that they support every answer claim. No saved source was fetched or retrieved.'),
    h('ol', null, ...rows.map(row => h('li', { key: row.id },
      h('strong', null, `Pasted context · ${row.id}`), h('blockquote', null, row.quote)))));
}
