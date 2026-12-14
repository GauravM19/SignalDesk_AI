import { createElement as h } from 'react';

/** Fixed local messages only: never render upstream exceptions or private API details. */
export function WorkspaceStatus({ loading, loaded, failed, busy, onRetry }) {
  if (loading) return h('p', { role: 'status' }, loaded ? 'Refreshing workspace records…' : 'Loading workspace records…');
  if (!failed) return null;
  return h('section', { className: 'workspace-load-error', role: 'alert', 'aria-labelledby': 'workspace-load-error-title' },
    h('h2', { id: 'workspace-load-error-title' }, loaded ? 'Workspace refresh failed' : 'Workspace records could not load'),
    h('p', null, loaded
      ? 'Previously loaded records are retained and may be out of date. Check the Java API and retry when ready.'
      : 'Records are unavailable, not empty. Check the Java API and retry. Load the workspace before saving records.'),
    h('button', { type: 'button', className: 'primary', disabled: busy, onClick: onRetry, 'aria-label': 'Retry loading workspace records' }, 'Retry workspace load')
  );
}
