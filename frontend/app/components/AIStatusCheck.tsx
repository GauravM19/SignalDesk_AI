'use client';
import {useEffect,useRef,useState} from 'react';
import {readAIStatus,type AIServiceMode} from '../lib/ai-status.mjs';
export default function AIStatusCheck({base}:{base:string}){
 const [mode,setMode]=useState<AIServiceMode|null>(null),[loading,setLoading]=useState(false),[message,setMessage]=useState('');
 const current=useRef<AbortController|null>(null),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;current.current?.abort();current.current=null;};},[]);
 async function check(){
  if(current.current)return;
  const controller=new AbortController();current.current=controller;setLoading(true);setMode(null);setMessage('');
  try{const result=await readAIStatus(base,undefined,controller.signal);if(alive.current&&current.current===controller)setMode(result.mode);}
  catch(error){if(alive.current&&current.current===controller)setMessage(error instanceof Error?error.message:'AI service status is unavailable.');}
  finally{if(alive.current&&current.current===controller){current.current=null;setLoading(false);}}
 }
 function cancel(){current.current?.abort();current.current=null;setLoading(false);setMessage('AI service status check cancelled.');}
 return <section className="panel source-text-editor" aria-labelledby="ai-status-title" aria-busy={loading}>
  <h2 id="ai-status-title">AI service connection</h2>
  <p className="field-help" id="ai-status-help">Check the AI service without sending your question or invoking a model. This does not test provider credentials, model access, remaining allowance or answer quality.</p>
  <div className="source-text-actions"><button type="button" onClick={check} disabled={loading} aria-describedby="ai-status-help">{loading?'Checking service…':'Check AI service'}</button>
   {loading&&<button type="button" onClick={cancel}>Cancel status check</button>}</div>
  {mode&&<p role="status">{mode==='demo'?'AI service responded. Configured mode: demo — no LLM generation.':`AI service responded. Configured mode: ${mode==='gemini'?'Gemini':'OpenAI'}. Provider access and quota have not been tested.`}</p>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
