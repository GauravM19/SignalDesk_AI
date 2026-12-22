'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {renameSource} from '../lib/source-rename.mjs';
import type {SavedSource} from '../lib/source-request.mjs';
import {useUnsavedChanges} from '../lib/useUnsavedChanges';
type Props={sources:SavedSource[];api:string;disabled:boolean;canStart:()=>boolean;onBusyChange:(busy:boolean)=>void;onSaved:(source:SavedSource)=>void;onFailure:(error:unknown)=>void};
export default function SourceRenameForm({sources,api,disabled,canStart,onBusyChange,onSaved,onFailure}:Props){
 const [baseline,setBaseline]=useState<SavedSource|null>(null),[draft,setDraft]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const active=useRef(false),alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const current=sources.find(source=>source.id===baseline?.id),dirty=!!baseline&&draft!==baseline.name;
 useUnsavedChanges(dirty);
 async function save(event:FormEvent){
  event.preventDefault();if(!baseline||!current||disabled||active.current||!canStart())return;
  active.current=true;setBusy(true);onBusyChange(true);setError('');setNotice('');
  try{const saved=await renameSource(baseline,draft,api);if(!alive.current)return;onSaved(saved);setBaseline(saved);setDraft(saved.name);setNotice('Source renamed. Its URL and saved text were not changed.');}
  catch(error){if(alive.current){onFailure(error);setError(error instanceof Error?error.message:'Could not confirm the rename. Refresh the workspace.');}}
  finally{active.current=false;if(alive.current){setBusy(false);onBusyChange(false);}}
 }
 return <section className="panel source-text-editor" aria-labelledby="rename-source-title">
  <h2 id="rename-source-title">Rename a saved source</h2><p className="field-help">Correct a label without deleting the source or its saved text. A changed name elsewhere requires a refresh and explicit reload.</p>
  <label className="form-label" htmlFor="rename-source">Source to rename</label>
  <select id="rename-source" value={baseline?.id||''} disabled={disabled||busy||dirty} onChange={event=>{const next=sources.find(source=>source.id===event.target.value)||null;setBaseline(next);setDraft(next?.name||'');setError('');setNotice('');}}>
   <option value="">Choose a source</option>{sources.map(source=><option key={source.id} value={source.id}>{source.name}</option>)}
  </select>
  {baseline&&!current&&<p role="alert">This source is absent from the workspace snapshot. Keep or copy your draft, then refresh.</p>}
  <form onSubmit={save} aria-label="Rename saved source" aria-busy={busy}>
   <label className="form-label" htmlFor="source-new-name">New name</label><input id="source-new-name" value={draft} onChange={event=>setDraft(event.target.value)} required maxLength={255} disabled={disabled||busy||!baseline} />
   <div className="source-text-actions"><button type="submit" disabled={disabled||busy||!current||!dirty||!draft.trim()}>{busy?'Renaming…':'Save source name'}</button>
    <button type="button" disabled={disabled||busy||!current} onClick={()=>{if(current){setBaseline(current);if(!dirty)setDraft(current.name);setNotice(dirty?'Latest workspace name loaded; your rename draft is kept.':'Workspace name loaded.');}}}>Load name from workspace snapshot</button>
    <button type="button" disabled={disabled||busy||!dirty} onClick={()=>{setDraft(baseline?.name||'');setNotice('Unsaved rename edits discarded locally.');}}>Discard rename edits</button></div>
  </form>
  {baseline&&<p className="field-help">Expected saved name: {baseline.name}. Refresh the workspace first if this may be stale.</p>}
  {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 </section>;
}
