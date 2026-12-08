'use client';

import { useState, type ComponentProps } from 'react';
import { SourceList } from './SourceList.mjs';
import { filterSources } from '../lib/source-search.mjs';

export default function SearchableSourceList(props: ComponentProps<typeof SourceList>) {
  const [query, setQuery] = useState('');
  const matches = filterSources(props.sources, query);
  const locked = props.busy || !!props.pendingRemovalId;
  return <div className="source-search">
    <label className="form-label" htmlFor="source-search">Find a saved source</label>
    <input id="source-search" type="search" value={query} maxLength={255} disabled={locked}
      onChange={event => setQuery(event.target.value)} aria-describedby="source-search-help" />
    <p id="source-search-help" className="field-help">Search loaded names, types and URLs—not feed contents.</p>
    {query && <button type="button" disabled={locked} onClick={() => { setQuery(''); document.getElementById('source-search')?.focus(); }}>Clear search</button>}
    <p role="status" className="field-help">Showing {matches.length} of {props.sources.length} loaded sources.</p>
    {!matches.length && query.trim() && <p>No saved sources match this search.</p>}
    <SourceList {...props} sources={matches} />
  </div>;
}
