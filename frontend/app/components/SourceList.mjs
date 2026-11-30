import { createElement as h } from 'react';

function feedLink(url) {
  try {
    const parsed = new URL(url);
    return ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password ? parsed.href : null;
  } catch { return null; }
}

function row(source) {
  const href = feedLink(source.url);
  return h('div', { className: 'source-row', key: source.id },
    h('div', null,
      h('strong', null, source.name),
      h('small', null, `${source.type} · Metadata saved`),
      href ? h('a', { href, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Open feed for ${source.name} (new tab)` }, 'Open feed (new tab)')
        : h('small', null, 'Feed link unavailable: use a valid public HTTP or HTTPS URL.')
    )
  );
}

/** A native disclosure keeps every record reachable without a large initial list. */
export function SourceList({ sources }) {
  const first = sources.slice(0, 5);
  const rest = sources.slice(5);
  return h('div', { className: 'source-list' },
    ...first.map(row),
    rest.length > 0 && h('details', { className: 'more-sources' },
      h('summary', null, `${rest.length} more saved ${rest.length === 1 ? 'source' : 'sources'}`),
      ...rest.map(row)
    )
  );
}
