'use client';
import {useState,type FormEvent} from 'react';
import {useResearch} from '../lib/useResearch';
import {useUnsavedChanges} from '../lib/useUnsavedChanges';
import CopyAnswer from '../components/CopyAnswer';
import {ContextCitations} from '../components/ContextCitations.mjs';
import {ResearchUsage} from '../components/ResearchUsage.mjs';
import {ResearchSubmission} from '../components/ResearchSubmission.mjs';
import {ResearchContextReset} from '../components/ResearchContextReset.mjs';

const AI=process.env.NEXT_PUBLIC_AI_URL||'http://localhost:4000';
export default function ResearchWorkspace(){
 const [question,setQuestion]=useState(''),[context,setContext]=useState('');
 const [quotes,setQuotes]=useState(false),[confirming,setConfirming]=useState(false),[notice,setNotice]=useState('');
 const research=useResearch();
 useUnsavedChanges(Boolean(question.trim()||context.trim()||research.loading));
 async function submit(event:FormEvent){event.preventDefault();setConfirming(false);setNotice('');await research.run(question,AI,context,quotes);}
 function reset(){if(!confirming||research.loading)return;setContext('');setQuotes(false);setConfirming(false);setNotice('Context cleared locally. Saved source text and the previous answer were not changed.');requestAnimationFrame(()=>document.getElementById('page-research-context')?.focus());}
 return <div className="workspace-page-grid">
  <section className="workspace-page-card" aria-labelledby="research-compose-title">
   <h2 id="research-compose-title">Ask about your material</h2>
   <form onSubmit={submit} aria-label="Dedicated research question" aria-busy={research.loading}>
    <label htmlFor="page-research-question">Your question</label>
    <textarea id="page-research-question" value={question} onChange={e=>setQuestion(e.target.value)} required minLength={3} maxLength={500} disabled={research.loading} aria-describedby="page-question-help" />
    <p id="page-question-help" className="field-help">{question.length}/500 characters. Ask about the supplied material, not general-purpose tasks.</p>
    <label htmlFor="page-research-context">Source context</label>
    <textarea id="page-research-context" className="research-page-context" value={context} onChange={e=>{setContext(e.target.value);setConfirming(false);setNotice('');}} maxLength={12000} disabled={research.loading} aria-describedby="page-context-help" />
    <p id="page-context-help" className="field-help">{context.length}/12,000 characters. Manually supplied text, not automatic retrieval. Do not paste secrets or personal data. Submitting may send this text to your configured model provider.</p>
    <label className="citation-option" htmlFor="page-context-quotes"><input id="page-context-quotes" type="checkbox" checked={quotes} onChange={e=>setQuotes(e.target.checked)} disabled={research.loading||!context.trim()} />Require exact quoted excerpts</label>
    <p className="field-help">Quote matching checks the supplied text, not whether every claim is supported.</p>
    <div className="workspace-page-actions"><button type="submit" disabled={research.loading}>{research.loading?'Researching…':'Ask SignalDesk'}</button>
     {research.loading&&<button type="button" onClick={()=>{research.cancel();requestAnimationFrame(()=>document.getElementById('page-research-question')?.focus());}}>Cancel research</button>}</div>
   </form>
   <ResearchContextReset hasContext={Boolean(context.trim())} confirming={confirming} busy={research.loading} onRequest={()=>setConfirming(true)} onConfirm={reset} onCancel={()=>{setConfirming(false);requestAnimationFrame(()=>document.getElementById('clear-research-context')?.focus());}} />
   {notice&&<p role="status">{notice}</p>}{research.notice&&<p role="status">{research.notice}</p>}
   {research.loading&&<p role="status">Waiting for the AI service…</p>}{research.error&&<p role="alert">{research.error}</p>}
  </section>
  <aside className="workspace-page-card workspace-page-guide" aria-labelledby="research-guide-title"><h2 id="research-guide-title">Before you ask</h2>
   <ol><li>Copy the non-sensitive text you want to work with.</li><li>Paste it into Source context and ask a specific question.</li><li>Review the answer and any exact quotes before relying on it.</li></ol>
   <p>A configured model abstains without context. Demo mode is illustrative, not evidence-backed research.</p>
   <p>Saved sources are not loaded here automatically. You can still use the saved-text editor and explicit handoff in <a href="/dashboard#sources">Overview</a>.</p>
   <p>Question, context and answers stay in this page session, not a saved conversation. Copy anything important before navigating away. Browser warnings are best effort.</p>
  </aside>
  {research.answer&&<section className="workspace-page-card workspace-page-answer" aria-labelledby="research-answer-title" aria-live="polite"><h2 id="research-answer-title">Answer</h2><p className="workspace-answer-label">{research.label}</p><ResearchSubmission submission={research.submission} /><p className="workspace-answer-text">{research.answer}</p>
   <ContextCitations citations={research.citations} /><ResearchUsage usage={research.tokenUsage} /><CopyAnswer key={`${research.label}:${research.answer}`} answer={research.answer} label={research.label} citations={research.citations} />
  </section>}
 </div>;
}
