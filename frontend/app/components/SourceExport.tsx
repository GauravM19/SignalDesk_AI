'use client';
import {useRef,useState} from 'react';
import {downloadSourceExport} from '../lib/source-export.mjs';
import type {SavedSource} from '../lib/source-request.mjs';

export default function SourceExport({sources,disabled}:{sources:SavedSource[];disabled:boolean}){
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const active=useRef(false);
 async function download(){
  if(disabled||active.current)return;active.current=true;setBusy(true);setNotice('');setError('');
  const count=sources.length;
  try{await downloadSourceExport(sources);setNotice(`CSV download requested for ${count} loaded source records. Check your downloads; the browser may preview or share the file instead.`);}
  catch(e){setError(e instanceof Error?e.message:'Could not confirm the export download request.');}
  finally{active.current=false;setBusy(false);}
 }
 return <div className="source-export">
  <button type="button" onClick={download} disabled={disabled||busy} aria-describedby="source-export-help">{busy?'Preparing export…':'Export all loaded sources (.csv)'}</button>
  <p id="source-export-help" className="field-help">Exports the full loaded metadata snapshot, not just search matches. No saved text, briefings or AI answers are included. Not a database backup. Refresh successfully first if records are stale.</p>
  {notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
 </div>;
}
