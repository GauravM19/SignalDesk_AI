'use client';
import {useEffect,useRef,useState} from 'react';
import {fetchSourcePage,appendSourcePages,type SourcePage} from '../../lib/source-page-request.mjs';
import SearchableSourceList from '../../components/SearchableSourceList';
const API=process.env.NEXT_PUBLIC_API_URL||'http://localhost:8080';
export default function SourceBrowser(){
 const [result,setResult]=useState<SourcePage|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const active=useRef<AbortController|null>(null),alive=useRef(true);
 useEffect(()=>{alive.current=true;void load(false);return()=>{alive.current=false;active.current?.abort();active.current=null;};},[]);
 async function load(append:boolean){
  if(active.current||(append&&(!result?.next||result.sources.length>=200)))return;
  const previous=result,controller=new AbortController();active.current=controller;setLoading(true);setError('');setNotice('');
  try{
   const next=await fetchSourcePage(API,undefined,controller.signal,append?previous?.next:null);
   if(alive.current&&active.current===controller)setResult(append&&previous?appendSourcePages(previous,next):next);
  }catch(e){if(alive.current&&active.current===controller)setError(e instanceof Error?e.message:'Could not load a source page.');}
  finally{if(alive.current&&active.current===controller){active.current=null;setLoading(false);}}
 }
 function cancel(){active.current?.abort();active.current=null;setLoading(false);setNotice('Source browsing request cancelled. Previously loaded records are unchanged.');}
 return <section className="workspace-page-card" aria-labelledby="source-browser-title" aria-busy={loading}>
  <h2 id="source-browser-title">Paged metadata browser</h2>
  <p><a href="/sources">Source management</a> keeps the existing create/rename/remove tools. This browser is read-only; use a record’s Manage source link to edit its metadata or text.</p>
  <p className="field-help">UUID order, not newest-first or relevance ranking. Changes between requests can move the visible set; restart after edits. The 200-record browser limit is not a server total.</p>
  <div className="workspace-page-actions"><button type="button" onClick={()=>{void load(false);}} disabled={loading}>Restart from first page</button>
   {loading&&<button type="button" onClick={cancel}>Cancel source loading</button>}</div>
  {loading&&<p role="status">Loading a source metadata page…</p>}{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {!result&&!loading&&<p>Source records are unavailable, not an empty library. Restart browsing to retry.</p>}
  {result&&<>
   <p role="status">{result.sources.length} metadata records loaded—not a total count.{result.hasMore?' More records were available when the last page loaded.':''}</p>
   {!result.sources.length&&<p>No source metadata was returned for this first page.</p>}
   <SearchableSourceList sources={result.sources} busy={loading} />
   {result.next&&result.sources.length<200&&<div className="workspace-page-actions"><button type="button" disabled={loading} onClick={()=>{void load(true);}}>Load next source page</button></div>}
   {result.hasMore&&result.sources.length>=200&&<p role="status">200 records loaded, the browser limit. No further pages will be loaded here. Restart for a fresh traversal; this is not the whole database.</p>}
  </>}
 </section>;
}
