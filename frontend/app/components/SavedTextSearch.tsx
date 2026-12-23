'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {searchSavedText,appendSavedTextMatches,type SavedTextMatches} from '../lib/source-text-search.mjs';
type Props={api:string;disabled:boolean;onUse:(text:string,name:string)=>boolean};
export default function SavedTextSearch({api,disabled,onUse}:Props){
  const [query,setQuery]=useState(''),[result,setResult]=useState<SavedTextMatches|null>(null);
  const [loading,setLoading]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const active=useRef<AbortController|null>(null),alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;active.current?.abort();active.current=null;};},[]);
  async function search(event:FormEvent){
    event.preventDefault();await runSearch(false);
  }
  async function runSearch(append:boolean){
    if(disabled||active.current||(append&&(!result?.next||result.matches.length>=50)))return;
    const previous=result;
    const controller=new AbortController();active.current=controller;setLoading(true);setError('');setNotice('');if(!append)setResult(null);
    try{
      const next=await searchSavedText(append&&previous?previous.query:query,api,undefined,controller.signal,append?previous?.next:null);
      if(alive.current&&active.current===controller)setResult(append&&previous?appendSavedTextMatches(previous,next):next);
    }catch(error){if(alive.current&&active.current===controller)setError(error instanceof Error?error.message:'Could not load matches.');}
    finally{if(alive.current&&active.current===controller){active.current=null;setLoading(false);}}
  }
  function cancel(){active.current?.abort();active.current=null;setLoading(false);setNotice('Saved-text search cancelled.');}
  return <section className="panel source-text-editor" aria-labelledby="saved-search-title">
    <h2 id="saved-search-title">Find saved text</h2>
    <p className="field-help" id="saved-search-help">Search a literal phrase in manually saved text, not source names, feed URLs or the web. Results are newest matching records, not a relevance or quality ranking. No AI tokens are used.</p>
    <form onSubmit={search} aria-label="Search saved source text" aria-busy={loading}>
      <label className="form-label" htmlFor="saved-search-query">Phrase to find</label>
      <input id="saved-search-query" value={query} onChange={event=>setQuery(event.target.value)} minLength={2} maxLength={100} required disabled={disabled||loading} aria-describedby="saved-search-help" />
      <div className="source-text-actions"><button type="submit" disabled={disabled||loading}>{loading?'Searching saved text…':'Search saved text'}</button>
      {loading&&<button type="button" onClick={cancel}>Cancel search</button>}</div>
    </form>
    {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
    {result&&<div className="saved-search-results">
      <p role="status">{result.matches.length?`${result.matches.length} matching saved-text records loaded for “${result.query}”.`:`No saved-text matches for “${result.query}”.`}{result.hasMore?' More matches exist.':''}</p>
      <p className="field-help">Snapshot only; records can move between pages after edits. Search again after changes. Excerpts are user-supplied text, not verified source evidence.</p>
      <ul>{result.matches.map(row=><li key={row.sourceId}>
        <h3>{row.name}</h3><p className="field-help">User-supplied · Saved version {row.version} · <time dateTime={row.updatedAt}>{row.updatedAt}</time></p>
        <blockquote>{row.excerpt}</blockquote>
        <button type="button" disabled={disabled||loading} onClick={()=>setNotice(onUse(row.excerpt,row.name)?'Excerpt copied into research context. Review it and submit a question when ready.':'Wait for research to finish or clear different research context first.')}>Use excerpt in research</button>
      </li>)}</ul>
      {result.next&&result.matches.length<50&&<div className="source-text-actions"><button type="button" disabled={disabled||loading} onClick={()=>{void runSearch(true);}}>Load more saved-text matches</button></div>}
      {result.matches.length>=50&&result.hasMore&&<p className="field-help">50 records loaded, the display limit. Refine your phrase and start a new search.</p>}
    </div>}
  </section>;
}

