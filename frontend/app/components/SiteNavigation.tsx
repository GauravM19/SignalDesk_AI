'use client';

import { useEffect, useRef } from 'react';
import { closeMenu, watchMenuDismissal } from '../lib/menu-dismissal.mjs';

const links = [
  ['#product', 'Product'],
  ['#workflow', 'How it works'],
  ['#demo', 'Live demo'],
  ['#tech', 'Technology']
];

export default function SiteNavigation() {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (menu.current) return watchMenuDismissal(menu.current, document);
  }, []);
  return <>
    <div className="nav-links">
      {links.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
    </div>
    <details ref={menu} className="mobile-menu" onKeyDown={event => {
      if (event.key === 'Escape' && event.currentTarget.open) {
        event.preventDefault();
        closeMenu(event.currentTarget, true);
      }
    }}>
      <summary aria-controls="mobile-navigation">Menu</summary>
      <div id="mobile-navigation" className="mobile-nav-links" onClick={event => {
        if (event.target instanceof Element && event.target.closest('a')) {
          closeMenu(menu.current, true);
        }
      }}>
        {links.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
        <a href="/dashboard">Open workspace</a>
      </div>
    </details>
  </>;
}
