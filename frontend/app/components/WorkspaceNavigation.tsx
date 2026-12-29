'use client';

import { useEffect, useState } from 'react';

const sections = [
  ['#overview', 'Overview'], ['#sources', 'Sources'],
  ['#briefings', 'Briefings'], ['#chat', 'Research chat']
];

export default function WorkspaceNavigation() {
  const [active, setActive] = useState('#overview');
  useEffect(() => {
    const sync = () => setActive(sections.some(([href]) => href === window.location.hash)
      ? window.location.hash : '#overview');
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  return <nav aria-label="Workspace sections" className="workspace-sections">
    {sections.map(([href, label]) => <a key={href} href={href}
      className={active === href ? 'active' : undefined}
      aria-current={active === href ? 'location' : undefined}>{label}</a>)}
    <a href="/sources">Sources page</a>
    <a href="/research">Research page</a>
    <a href="/briefings">Briefings page</a>
    <a href="/settings">Settings & connections</a>
  </nav>;
}

