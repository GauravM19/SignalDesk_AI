'use client';
import {useEffect,useRef,useState} from 'react';
import {createReadSession,type WorkspaceSession} from '../../lib/workspace-session.mjs';
import {fetchSource} from '../../lib/workspace-request.mjs';
import type {SavedSource} from '../../lib/source-request.mjs';
import {UnconfirmedWorkspaceWrite} from '../../lib/workspace-write-error.mjs';
import SourceTextEditor from '../../components/SourceTextEditor';
import SourceRenameForm from '../../components/SourceRenameForm';

const API=process.env.NEXT_PUBLIC_API_URL||'http://localhost:8080';
export default function SourceDetail({id}:{id:string}){
 const [source,setSource]=useState<SavedSource|null>(null),[loading,setLoading]=useState(true),[failed,setFailed]=useState(false),[missing,setMissing]=useState(false);
 const [writing,setWriting]=useState(false),[needsReview,setNeedsReview]=useState(false);
 const session=useRef<WorkspaceSession|null>(null),active=useRef(false),readLoading=useRef(true),ready=useRef(false),review=useRef(false);
 useEffect(()=>{
  const owner=createReadSession<SavedSource|null>(state=>{
   readLoading.current=state.loading;setLoading(state.loading);setFailed(state.failed);
   if(state.loading||state.failed)ready.current=false;
   if(state.snapshot!==undefined){
    setMissing(state.snapshot===null);ready.current=state.snapshot!==null;
    if(state.snapshot){setSource(state.snapshot);review.current=false;setNeedsReview(false);}
   }
  },(base,signal)=>fetchSource(id,base,undefined,signal));session.current=owner;void owner.load(API);
  return()=>{owner.dispose();if(session.current===owner)session.current=null;};
 },[id]);
 function refresh(){if(active.current||readLoading.current)return;void session.current?.load(API);}
 function canWrite(){return ready.current&&!readLoading.current&&!active.current&&!review.current;}
 function onBusyChange(busy:boolean){active.current=busy;setWriting(busy);}
 const blocked=!source||loading||failed||missing||writing||needsReview;
 return <>
  <p><a href="/sources">Back to source library</a></p>
  <div className="workspace-page-actions"><button type="button" className="primary" disabled={loading||writing} onClick={refresh}>Refresh source metadata</button></div>
  {loading&&<p role="status">Loading source metadata…</p>}
  {failed&&<p role="alert">Source metadata could not load. Check the Java API and retry. Any previous metadata and local text draft are retained; writes are paused.</p>}
  {missing&&<p role="alert">This source was not found by the API. Return to the library and refresh its records. Any local text draft is retained below; copy it before leaving.</p>}
  {needsReview&&<p role="alert">The rename was not confirmed. Refresh source metadata before more writes; nothing is retried automatically.</p>}
  {source&&<div className="workspace-page-grid">
   <section className="workspace-page-card" aria-labelledby="source-detail-title"><h2 id="source-detail-title">{source.name}</h2>
    {(loading||failed||missing)&&<p>Last confirmed metadata; it may be out of date.</p>}
    <dl><dt>Source ID</dt><dd>{source.id}</dd><dt>Type</dt><dd>{source.type}</dd><dt>Feed URL</dt><dd>{source.url}</dd></dl>
    <p>This is saved metadata, not proof of fetched or indexed feed content.</p>
   </section>
   <aside className="workspace-page-card workspace-page-guide"><h2>Using this source</h2><p>Load its saved text explicitly before creating, replacing or clearing it. Refreshing metadata does not discard the text editor or automatically reload its version.</p><p>Use non-sensitive text only. For a question, copy the text you want to send into the separate <a href="/research">Research page</a>. No draft or source context is transferred automatically.</p><p>Source removal is available in the <a href="/sources">source library</a> and deletes any saved text.</p></aside>
   <div className="workspace-page-card"><SourceRenameForm sources={[source]} api={API} disabled={blocked} canStart={canWrite} onBusyChange={onBusyChange}
    onSaved={setSource} onFailure={error=>{if(error instanceof UnconfirmedWorkspaceWrite){review.current=true;setNeedsReview(true);}}} /></div>
   <div className="workspace-page-card"><SourceTextEditor sources={[source]} initialSourceId={source.id} api={API} disabled={blocked} canStart={canWrite} onBusyChange={onBusyChange} /></div>
  </div>}
 </>;
}
