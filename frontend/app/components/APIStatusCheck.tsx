'use client';
import {useEffect,useRef,useState} from 'react';
import {readAPIStatus} from '../lib/api-status.mjs';
export default function APIStatusCheck({base}:{base:string}){
 const [loading,setLoading]=useState(false),[message,setMessage]=useState('');
 const current=useRef<AbortController|null>(null),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;current.current?.abort();current.current=null;};},[]);
 async function check(){
  if(current.current)return;
  const controller=new AbortController();current.current=controller;setLoading(true);setMessage('');
  try{await readAPIStatus(base,undefined,controller.signal);if(alive.current&&current.current===controller)setMessage('Java API responded with the expected service identity. Database operations and authentication were not tested.');}
  catch(e){if(alive.current&&current.current===controller)setMessage(e instanceof Error?e.message:'API connection check failed.');}
  finally{if(alive.current&&current.current===controller){current.current=null;setLoading(false);}}
 }
 function cancel(){current.current?.abort();current.current=null;setLoading(false);setMessage('API connection check cancelled.');}
 return <section className="panel source-text-editor" aria-labelledby="api-status-title" aria-busy={loading}><h2 id="api-status-title">Java API connection</h2>
  <p className="field-help" id="api-status-help">A read-only process check. It does not load your records, modify the database or call a model.</p>
  <div className="source-text-actions"><button type="button" disabled={loading} onClick={check} aria-describedby="api-status-help">{loading?'Checking API…':'Check Java API'}</button>
   {loading&&<button type="button" onClick={cancel}>Cancel API check</button>}</div>{message&&<p role="status">{message}</p>}
 </section>;
}
