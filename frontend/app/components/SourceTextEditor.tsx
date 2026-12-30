'use client';
import {useEffect,useRef,useState} from 'react';
import type {SavedSource} from '../lib/source-request.mjs';
import {useUnsavedChanges} from '../lib/useUnsavedChanges';
import {readSourceText,saveSourceText,clearSourceText,reconcileTextDraft,type SourceTextRecord} from '../lib/source-text-request.mjs';
type Props={sources:SavedSource[];api:string;disabled:boolean;canStart:()=>boolean;onBusyChange:(busy:boolean)=>void;onUse?:(text:string,name:string)=>boolean;initialSourceId?:string};
export default function SourceTextEditor({sources,api,disabled,canStart,onBusyChange,onUse,initialSourceId}:Props){
 const [id,setId]=useState(()=>initialSourceId&&sources.some(source=>source.id===initialSourceId)?initialSourceId:''),[record,setRecord]=useState<SourceTextRecord|null|undefined>(undefined);
 const [draft,setDraft]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [confirmClear,setConfirmClear]=useState(false),[needsReload,setNeedsReload]=useState(false);
 const active=useRef(false),alive=useRef(true),readController=useRef<AbortController|null>(null);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;readController.current?.abort();};},[]);
 const source=sources.find(item=>item.id===id),dirty=draft!==(record?.text||'');
 useUnsavedChanges(dirty||(busy&&confirmClear));
 const blocked=disabled||busy||!source;
 function begin(){if(active.current||blocked||!canStart())return false;active.current=true;setBusy(true);onBusyChange(true);setError('');setNotice('');return true;}
 function finish(){active.current=false;if(alive.current){setBusy(false);onBusyChange(false);}}
 async function load(){
  if(!begin())return;
  const controller=new AbortController();readController.current=controller;
  try {
   const next=await readSourceText(id,api,undefined,controller.signal);
   if(!alive.current)return;
   setDraft(reconcileTextDraft(draft,record,next));setRecord(next);setNeedsReload(false);setConfirmClear(false);
   setNotice(dirty?'Latest saved text loaded; your unsaved draft is kept for comparison.':next?'Saved user-supplied text loaded. No feed was fetched.':'No saved text was returned. You can create text if this source still exists.');
  }catch(e){if(alive.current){setNeedsReload(true);setError(e instanceof Error?e.message:'Could not load saved text.');}}
  finally{readController.current=null;finish();}
 }
 async function save(){
  if(record===undefined||needsReload||!dirty||!begin())return;
  try{
   const next=await saveSourceText(id,draft,record,api);
   if(!alive.current)return;
   setRecord(next);setDraft(next.text);setConfirmClear(false);setNotice('Source text saved in the database as user-supplied text. It is not verified URL content.');
  }catch(e){if(alive.current){setNeedsReload(true);setError(e instanceof Error?e.message:'Save uncertain. Reload before retrying.');}}
  finally{finish();}
 }
 async function clear(){
  if(!record||!confirmClear||needsReload||dirty||!begin())return;
  try{
   await clearSourceText(id,record,api);
   if(!alive.current)return;
   setRecord(null);setDraft('');setConfirmClear(false);setNotice('Saved text cleared. Source metadata is kept.');
   requestAnimationFrame(()=>document.getElementById('load-source-text')?.focus());
  }catch(e){if(alive.current){setNeedsReload(true);setConfirmClear(false);setError(e instanceof Error?e.message:'Clear uncertain. Reload before retrying.');}}
  finally{finish();}
 }
 return <section className="panel source-text-editor" aria-labelledby="saved-text-title" aria-busy={busy}>
  <h2 id="saved-text-title">Saved source text</h2>
  <p className="field-help" id="saved-text-help">Store non-sensitive text you supply. No URL is fetched or indexed, and text is not sent to the AI until you submit a research question.</p>
  {dirty&&<p className="field-help" role="status">Unsaved text edits. Save or copy them before leaving; browser warnings are not guaranteed, especially on mobile.</p>}
  <label className="form-label" htmlFor="text-source">Source</label>
  <select id="text-source" value={id} disabled={disabled||busy||dirty||confirmClear} onChange={e=>{setId(e.target.value);setRecord(undefined);setDraft('');setError('');setNotice('');setNeedsReload(false);}}>
   <option value="">Choose a saved source</option>{sources.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
  </select>
  {!sources.length&&<p className="field-help">Load the workspace and save a source first.</p>}
  {id&&!source&&<p role="alert">The selected source is absent from this snapshot. Keep or copy your draft and refresh the workspace.</p>}
  <div className="source-text-actions"><button id="load-source-text" type="button" disabled={blocked} onClick={load}>{busy?'Working…':'Load / reload saved text'}</button>
  <button type="button" disabled={disabled||busy||!dirty} onClick={()=>{setDraft(record?.text||'');setConfirmClear(false);setNotice('Unsaved changes discarded locally. Nothing was written.');}}>Discard unsaved changes</button></div>
  <label className="form-label" htmlFor="saved-source-text">Your source text</label>
  <textarea id="saved-source-text" value={draft} onChange={e=>{setDraft(e.target.value);setConfirmClear(false);}} disabled={busy||record===undefined} readOnly={disabled} maxLength={12000} aria-describedby="saved-text-help saved-text-count" />
  <p className="field-help" id="saved-text-count">{draft.length}/12,000 characters · {record?'Saved version '+record.version:record===undefined?'Load before editing':'No saved text loaded'}</p>
  {record&&dirty&&<details><summary>Compare currently loaded saved text</summary><pre>{record.text}</pre></details>}
  <div className="source-text-actions">
   <button type="button" disabled={blocked||record===undefined||needsReload||!dirty||!draft.trim()} onClick={save}>{record?'Replace saved text':'Create saved text'}</button>
   {onUse&&<button type="button" disabled={blocked||!record||dirty||needsReload} onClick={()=>{if(record&&source){setNotice(onUse(record.text,source.name)?'Saved text copied into research context. Submit a question when ready.':'Wait for research to finish or clear different research context before loading this text.');}}}>Use saved text in research</button>}
   <button id="request-clear-source-text" type="button" disabled={blocked||!record||dirty||needsReload} onClick={()=>setConfirmClear(true)}>Clear saved text…</button>
  </div>
  {confirmClear&&<div className="source-text-confirm"><p>Clear the saved text for this source? Source metadata will remain.</p><button type="button" disabled={blocked||dirty||needsReload} onClick={clear}>Confirm clear saved text</button><button type="button" disabled={blocked} onClick={()=>{setConfirmClear(false);requestAnimationFrame(()=>document.getElementById('request-clear-source-text')?.focus());}}>Keep saved text</button></div>}
  {needsReload&&<p className="field-help">Reload the current saved version before another write. Your draft is retained.</p>}
  {error&&<p className="research-error" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 </section>;
}



