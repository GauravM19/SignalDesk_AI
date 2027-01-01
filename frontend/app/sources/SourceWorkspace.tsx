'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {createReadSession,type WorkspaceSession} from '../lib/workspace-session.mjs';
import {fetchSources} from '../lib/workspace-request.mjs';
import {saveSource,type SavedSource} from '../lib/source-request.mjs';
import {deleteSource} from '../lib/source-delete.mjs';
import {UnconfirmedWorkspaceWrite} from '../lib/workspace-write-error.mjs';
import {canStartWorkspaceWrite} from '../lib/workspace-write.mjs';
import {useUnsavedChanges} from '../lib/useUnsavedChanges';
import SearchableSourceList from '../components/SearchableSourceList';
import SourceRenameForm from '../components/SourceRenameForm';
import SourceExport from '../components/SourceExport';
import {WorkspaceStatus} from '../components/WorkspaceStatus.mjs';
import {UnconfirmedWriteNotice} from '../components/UnconfirmedWriteNotice.mjs';

const API=process.env.NEXT_PUBLIC_API_URL||'http://localhost:8080';
export default function SourceWorkspace(){
 const [sources,setSources]=useState<SavedSource[]>([]),[name,setName]=useState(''),[url,setUrl]=useState('');
 const [loaded,setLoaded]=useState(false),[loading,setLoading]=useState(true),[failed,setFailed]=useState(false),[writing,setWriting]=useState(false);
 const [needsReview,setNeedsReview]=useState(false),[pending,setPending]=useState(''),[acknowledged,setAcknowledged]=useState(false);
 const [error,setError]=useState(''),[notice,setNotice]=useState('');
 const session=useRef<WorkspaceSession|null>(null),alive=useRef(true),active=useRef(false),readLoading=useRef(true),loadedRef=useRef(false),reviewRef=useRef(false);
 useUnsavedChanges(Boolean(name||url||writing));
 useEffect(()=>{
  alive.current=true;
  const owner=createReadSession<SavedSource[]>(state=>{
   readLoading.current=state.loading;setLoading(state.loading);setFailed(state.failed);
   if(state.snapshot){setSources(state.snapshot);setLoaded(true);loadedRef.current=true;reviewRef.current=false;setNeedsReview(false);}
  },(base,signal)=>fetchSources(base,undefined,signal));session.current=owner;void owner.load(API);
  return()=>{alive.current=false;owner.dispose();if(session.current===owner)session.current=null;};
 },[]);
 const blocked=!loaded||loading||writing||needsReview;
 function canWrite(){return canStartWorkspaceWrite({loaded:loadedRef.current,refreshing:readLoading.current,writing:active.current,pendingRemoval:false,needsRefresh:reviewRef.current});}
 function requireReview(){reviewRef.current=true;setNeedsReview(true);}
 function refresh(){if(active.current||readLoading.current||pending)return;void session.current?.load(API);}
 function begin(){active.current=true;setWriting(true);setError('');setNotice('');}
 function finish(){active.current=false;if(alive.current)setWriting(false);}
 async function create(event:FormEvent){
  event.preventDefault();if(pending||!canWrite())return;begin();
  try{const next=await saveSource(name,url,API);if(!alive.current)return;
   setSources(current=>[...current.filter(row=>row.id!==next.id),next]);setName('');setUrl('');setNotice(`Saved “${next.name}”. No feed was fetched or indexed.`);
  }catch(e){if(alive.current){if(e instanceof UnconfirmedWorkspaceWrite)requireReview();setError(e instanceof Error?e.message:'Could not confirm source creation.');}}
  finally{finish();}
 }
 async function remove(source:SavedSource){
  if(pending!==source.id||!acknowledged||!canWrite())return;begin();
  try{const result=await deleteSource(source.id,API);if(!alive.current)return;
   setSources(current=>current.filter(row=>row.id!==source.id));setNotice(result.alreadyAbsent?'The source was already absent. The list is updated.':`Removed “${source.name}” and any saved source text. Briefing drafts were kept.`);
  }catch(e){if(alive.current){requireReview();setError(e instanceof Error?e.message:'Could not confirm source removal.');}}
  finally{finish();if(alive.current){setPending('');setAcknowledged(false);requestAnimationFrame(()=>document.getElementById('page-sources-title')?.focus());}}
 }
 return <>
  <p>Large library? <a href="/sources/browse">Browse sources in bounded pages</a> without waiting for the complete list.</p>
  <WorkspaceStatus loading={loading} loaded={loaded} failed={failed} busy={loading||writing||Boolean(pending)} onRetry={refresh} />
  <UnconfirmedWriteNotice needsRefresh={needsReview} busy={loading||writing} onRefresh={refresh} />
  <div className="workspace-page-actions"><button className="primary" type="button" onClick={refresh} disabled={loading||writing||Boolean(pending)}>Refresh source records</button></div>
  {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  <div className="workspace-page-grid">
   <section className="workspace-page-card" aria-labelledby="page-sources-title"><h2 id="page-sources-title" tabIndex={-1}>Saved sources</h2>
    <p role="status">{loaded?`${sources.length} source records loaded.`:'Source count is unavailable until records load.'}</p>
    {loaded&&failed&&<p role="status">Showing the last loaded records; refresh failed. These may be out of date.</p>}
    {loaded&&!sources.length&&<p>No saved sources yet. Add source metadata using the form.</p>}
    <SourceExport sources={sources} disabled={blocked||failed||Boolean(pending)} />
    {loaded&&<SearchableSourceList sources={sources} pendingRemovalId={pending} removalAcknowledged={acknowledged} onAcknowledgeRemoval={setAcknowledged} busy={blocked}
     onRequestRemoval={source=>{if(!blocked&&!pending){setPending(source.id);setAcknowledged(false);setError('');setNotice('');}}} onConfirmRemoval={remove}
     onCancelRemoval={()=>{const id=pending;setPending('');setAcknowledged(false);requestAnimationFrame(()=>document.getElementById(`remove-source-${id}`)?.focus());}} />}
   </section>
   <section className="workspace-page-card" aria-labelledby="page-source-create-title"><h2 id="page-source-create-title">Add a source</h2>
    <form onSubmit={create} aria-label="Save source metadata on the sources page" aria-busy={writing}>
     <label htmlFor="page-source-name">Source name</label><input id="page-source-name" value={name} onChange={e=>setName(e.target.value)} required maxLength={255} disabled={blocked||Boolean(pending)} />
     <label htmlFor="page-source-url">RSS feed URL</label><input id="page-source-url" type="url" value={url} onChange={e=>setUrl(e.target.value)} required maxLength={1000} disabled={blocked||Boolean(pending)} aria-describedby="page-source-help" />
     <p id="page-source-help" className="field-help">Use an HTTP(S) URL without login details or fragments. Saving stores metadata only, not feed contents.</p>
     <div className="workspace-page-actions"><button type="submit" disabled={blocked||Boolean(pending)}>{writing?'Working…':'Save source metadata'}</button></div>
    </form><p className="field-help">Unsent edits are not autosaved. Unconfirmed writes require a complete refresh before more changes; requests are never retried automatically.</p>
   </section>
   <div className="workspace-page-card"><SourceRenameForm sources={sources} api={API} disabled={blocked||Boolean(pending)}
    canStart={()=>!pending&&canWrite()} onBusyChange={busy=>{active.current=busy;setWriting(busy);if(busy){setError('');setNotice('');}}}
    onSaved={saved=>{setSources(current=>current.map(source=>source.id===saved.id?saved:source));setNotice(`Renamed “${saved.name}”. Its URL and saved text are unchanged.`);}}
    onFailure={e=>{if(e instanceof UnconfirmedWorkspaceWrite)requireReview();}} /></div>
   <aside className="workspace-page-card workspace-page-guide"><h2>Working with source text</h2><p>This page manages metadata only. To store text you supply, search saved passages or load text into research context, use the existing <a href="/dashboard#sources">dashboard source tools</a>.</p><p>No background feed synchronisation is running. Opening a feed link visits its website in a new tab; it does not import that content into SignalDesk.</p><p>Keep this local prototype private and use non-sensitive data. Workspace ownership and authentication are not implemented.</p></aside>
  </div>
 </>;
}
