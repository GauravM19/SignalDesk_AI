import { createElement as h } from 'react';

function feedLink(url) {
  try {
    const parsed = new URL(url);
    return ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password ? parsed.href : null;
  } catch { return null; }
}

function row(source, actions) {
  const href = feedLink(source.url);
  return h('div', { className: 'source-row', key: source.id },
    h('div', null,
      h('strong', null, source.name),
      h('small', null, `${source.type} · Metadata saved`),
      typeof source.id==='string'&&source.id.length===36&&/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(source.id)
        ?h('a',{href:'/sources/'+encodeURIComponent(source.id),'aria-label':`Manage ${source.name}`},'Manage source'):null,
      href ? h('a', { href, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Open feed for ${source.name} (new tab)` }, 'Open feed (new tab)')
        : h('small', null, 'Feed link unavailable: use a valid public HTTP or HTTPS URL.'),
      actions.onRequestRemoval && (actions.pendingRemovalId === source.id
        ? h('div', { className: 'source-removal', role: 'group', 'aria-label': `Confirm removal of ${source.name}`, 'aria-busy': actions.busy },
          h('p', null, `Remove ${source.name} from saved sources? This deletes its stored metadata and any saved source text, and cannot be undone from this page. Rename the source instead if you only need to change its label.`),
          h('label', {className:'source-removal-ack',htmlFor:`ack-source-removal-${source.id}`},
            h('input',{id:`ack-source-removal-${source.id}`,type:'checkbox',checked:actions.removalAcknowledged===true,disabled:actions.busy,
              onChange:event=>actions.onAcknowledgeRemoval?.(event.target.checked)}),
            'I understand that removing this source also deletes any saved source text.'),
          h('button', { type: 'button', disabled: actions.busy || actions.removalAcknowledged!==true,
            onClick: () => {if(!actions.busy&&actions.removalAcknowledged===true)actions.onConfirmRemoval(source);} }, actions.busy ? 'Removing…' : 'Confirm removal'),
          h('button', { type: 'button', disabled: actions.busy, onClick: actions.onCancelRemoval, autoFocus: true }, 'Keep source')
        )
        : h('button', { type: 'button', id: `remove-source-${source.id}`, className: 'remove-source', disabled: actions.busy || !!actions.pendingRemovalId, 'aria-label': `Remove ${source.name}`, onClick: () => actions.onRequestRemoval(source) }, 'Remove source'))
    )
  );
}

/** A native disclosure keeps every record reachable without a large initial list. */
export function SourceList({ sources, ...actions }) {
  const first = sources.slice(0, 5);
  const rest = sources.slice(5);
  return h('div', { className: 'source-list' },
    ...first.map(source => row(source, actions)),
    rest.length > 0 && h('details', { className: 'more-sources' },
      h('summary', null, `${rest.length} more saved ${rest.length === 1 ? 'source' : 'sources'}`),
      ...rest.map(source => row(source, actions))
    )
  );
}

