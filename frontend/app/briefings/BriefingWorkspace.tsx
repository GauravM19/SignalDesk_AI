'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {createReadSession,type WorkspaceSession} from '../lib/workspace-session.mjs';
import {fetchBriefings} from '../lib/workspace-request.mjs';
import {saveBriefing} from '../lib/briefing-request.mjs';
import {deleteBriefing} from '../lib/briefing-delete.mjs';
import {UnconfirmedWorkspaceWrite} from '../lib/workspace-write-error.mjs';
import {canStartWorkspaceWrite} from '../lib/workspace-write.mjs';
import {useUnsavedChanges} from '../lib/useUnsavedChanges';
import {BriefingList,type DraftBriefing} from '../components/BriefingList.mjs';
import {WorkspaceStatus} from '../components/WorkspaceStatus.mjs';
import {UnconfirmedWriteNotice} from '../components/UnconfirmedWriteNotice.mjs';

const API=process.env.NEXT_PUBLIC_API_URL||'http://localhost:8080';
export default function BriefingWorkspace(){
 const [briefings,setBriefings]=useState<DraftBriefing[]>([]),[title,setTitle]=useState(''),[topic,setTopic]=useState(''),[time,setTime]=useState('08:00');
 const [loaded,setLoaded]=useState(false),[loading,setLoading]=useState(true),[failed,setFailed]=useState(false),[writing,setWriting]=useState(false);
 const [needsReview,setNeedsReview]=useState(false),[pending,setPending]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const session=useRef<WorkspaceSession|null>(null),alive=useRef(true),active=useRef(false),readLoading=useRef(true),loadedRef=useRef(false),reviewRef=useRef(false);
 useUnsavedChanges(Boolean(title||topic||writing));
 useEffect(()=>{
  alive.current=true;
  const owner=createReadSession<DraftBriefing[]>(state=>{
   readLoading.current=state.loading;setLoading(state.loading);setFailed(state.failed);
   if(state.snapshot){setBriefings(state.snapshot);setLoaded(true);loadedRef.current=true;reviewRef.current=false;setNeedsReview(false);}
  },(base,signal)=>fetchBriefings(base,undefined,signal));session.current=owner;void owner.load(API);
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
  try{const next=await saveBriefing(title,topic,time,API);if(!alive.current)return;
   setBriefings(current=>[next,...current.filter(row=>row.id!==next.id)]);setTitle('');setTopic('');setNotice(`Saved draft “${next.title}”. No generation or delivery was scheduled.`);
  }catch(e){if(alive.current){if(e instanceof UnconfirmedWorkspaceWrite)requireReview();setError(e instanceof Error?e.message:'Could not confirm draft creation.');}}
  finally{finish();}
 }
 async function remove(draft:DraftBriefing){
  if(pending!==draft.id||!canWrite())return;begin();
  try{const result=await deleteBriefing(draft.id,API);if(!alive.current)return;
   setBriefings(current=>current.filter(row=>row.id!==draft.id));setNotice(result.alreadyAbsent?'The draft was already absent. The list is updated.':`Removed draft “${draft.title}”. Sources and saved source text were kept.`);
  }catch(e){if(alive.current){requireReview();setError(e instanceof Error?e.message:'Could not confirm draft removal.');}}
  finally{finish();if(alive.current){setPending('');requestAnimationFrame(()=>document.getElementById('page-briefings-title')?.focus());}}
 }
 return <>
  <WorkspaceStatus loading={loading} loaded={loaded} failed={failed} busy={loading||writing||Boolean(pending)} onRetry={refresh} />
  <UnconfirmedWriteNotice needsRefresh={needsReview} busy={loading||writing} onRefresh={refresh} />
  <div className="workspace-page-actions"><button className="primary" type="button" onClick={refresh} disabled={loading||writing||Boolean(pending)}>Refresh draft records</button></div>
  {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  <div className="workspace-page-grid">
   <section className="workspace-page-card" aria-labelledby="page-briefings-title"><h2 id="page-briefings-title" tabIndex={-1}>Saved drafts</h2>
    <p role="status">{loaded?`${briefings.length} draft records loaded.`:'Draft count is unavailable until records load.'}</p>
    {loaded&&!briefings.length&&<p>No saved drafts yet. Create a plan using the form.</p>}
    <BriefingList briefings={briefings} pendingRemovalId={pending} busy={blocked} onRequestRemoval={draft=>{if(!blocked&&!pending)setPending(draft.id);}} onConfirmRemoval={remove} onCancelRemoval={()=>{const id=pending;setPending('');requestAnimationFrame(()=>document.getElementById(`remove-briefing-${id}`)?.focus());}} />
   </section>
   <section className="workspace-page-card" aria-labelledby="page-briefing-create-title"><h2 id="page-briefing-create-title">Create a draft</h2>
    <p id="page-briefing-help" className="field-help">Saved in the database. Requested time is a draft preference only; generation, scheduling and delivery are not implemented.</p>
    <form onSubmit={create} aria-label="Create a briefing draft on the briefings page" aria-busy={writing}>
     <label htmlFor="page-briefing-title">Title</label><input id="page-briefing-title" value={title} onChange={e=>setTitle(e.target.value)} required maxLength={200} disabled={blocked||Boolean(pending)} aria-describedby="page-briefing-help" />
     <label htmlFor="page-briefing-topic">Topic</label><input id="page-briefing-topic" value={topic} onChange={e=>setTopic(e.target.value)} required maxLength={200} disabled={blocked||Boolean(pending)} />
     <label htmlFor="page-briefing-time">Requested time</label><input id="page-briefing-time" type="time" value={time} onChange={e=>setTime(e.target.value)} required disabled={blocked||Boolean(pending)} />
     <div className="workspace-page-actions"><button type="submit" disabled={blocked||Boolean(pending)}>{writing?'Working…':'Save briefing draft'}</button></div>
    </form><p className="field-help">Unsent form entries are not autosaved. Copy them before leaving. Unconfirmed writes pause further changes until a complete refresh succeeds; nothing is retried automatically.</p>
   </section>
  </div>
 </>;
}
