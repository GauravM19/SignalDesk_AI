import { createElement as h } from 'react';

/** Never render raw exception messages, request details or stack traces. */
export function PageError({ onRetry }) {
  return h('main', { className: 'not-found', 'aria-labelledby': 'page-error-title' },
    h('a', { className: 'brand', href: '/', 'aria-label': 'SignalDesk home' },
      h('span', { className: 'brand-mark', 'aria-hidden': true }, 'S'), ' SignalDesk'),
    h('section', { className: 'not-found-card', role: 'alert' },
      h('p', { className: 'section-kicker' }, 'PAGE COULD NOT LOAD'),
      h('h1', { id: 'page-error-title' }, 'Let’s get you back on track.'),
      h('p', null, 'Something went wrong while displaying this page. Try loading it again, or return home.'),
      h('p', null, 'If a save was in progress, refresh the workspace and check your saved records before submitting it again.'),
      h('div', { className: 'not-found-actions' },
        h('button', { type: 'button', className: 'primary', onClick: onRetry }, 'Try again'),
        h('a', { className: 'secondary', href: '/' }, 'Back to home'),
        h('a', { className: 'secondary', href: '/dashboard' }, 'Open workspace')
      )
    )
  );
}
