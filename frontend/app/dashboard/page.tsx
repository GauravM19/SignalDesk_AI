'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import SiteFooter from '../components/SiteFooter';
import WorkspaceNavigation from '../components/WorkspaceNavigation';
import SearchableSourceList from '../components/SearchableSourceList';
import CopyAnswer from '../components/CopyAnswer';
import { ResearchUsage } from '../components/ResearchUsage.mjs';
import { ResearchSubmission } from '../components/ResearchSubmission.mjs';
import { ContextCitations } from '../components/ContextCitations.mjs';
import SourceTextEditor from '../components/SourceTextEditor';
import SourceRenameForm from '../components/SourceRenameForm';
import AIStatusCheck from '../components/AIStatusCheck';
import { ResearchContextReset } from '../components/ResearchContextReset.mjs';
import SavedTextSearch from '../components/SavedTextSearch';
import { BriefingList } from '../components/BriefingList.mjs';
import { deleteBriefing } from '../lib/briefing-delete.mjs';
import { WorkspaceStatus } from '../components/WorkspaceStatus.mjs';
import { canStartWorkspaceWrite } from '../lib/workspace-write.mjs';
import { UnconfirmedWorkspaceWrite } from '../lib/workspace-write-error.mjs';
import { UnconfirmedWriteNotice } from '../components/UnconfirmedWriteNotice.mjs';
import { useUnsavedChanges } from '../lib/useUnsavedChanges';
import { saveBriefing } from '../lib/briefing-request.mjs';
import { useResearch } from '../lib/useResearch';
import { saveSource } from '../lib/source-request.mjs';
import { deleteSource } from '../lib/source-delete.mjs';
import { createWorkspaceSession, type WorkspaceSession } from '../lib/workspace-session.mjs';

type Source = { id: string; name: string; type: string; url: string; status: string };
type Briefing = { id: string; title: string; topic: string; summary: string; deliveryTime: string; status: string };

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';
const AI = process.env.NEXT_PUBLIC_AI_URL || 'http://localhost:4000';

export default function Dashboard() {
  const [sources, setSources] = useState<Source[]>([]);
  const [briefings, setBriefings] = useState<Briefing[]>([]);
  const [briefingTitle, setBriefingTitle] = useState('');
  const [briefingTopic, setBriefingTopic] = useState('');
  const [briefingTime, setBriefingTime] = useState('08:00');
  const [savingBriefing, setSavingBriefing] = useState(false);
  const [removingBriefing, setRemovingBriefing] = useState(false);
  const [pendingBriefingRemovalId, setPendingBriefingRemovalId] = useState('');
  const [briefingRemovalNeedsRefresh, setBriefingRemovalNeedsRefresh] = useState(false);
  const [briefingSuccess, setBriefingSuccess] = useState('');
  const [briefingError, setBriefingError] = useState('');
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  useUnsavedChanges(Boolean(name || url || briefingTitle || briefingTopic));
  const [savingSource, setSavingSource] = useState(false);
  const [removingSource, setRemovingSource] = useState(false);
  const [sourceTextBusy, setSourceTextBusy] = useState(false);
  const [pendingRemovalId, setPendingRemovalId] = useState('');
  const [sourceRemovalAcknowledged, setSourceRemovalAcknowledged] = useState(false);
  const workspaceWriteInFlight = useRef(false);
  const writeNeedsRefreshRef = useRef(false);
  const [writeNeedsRefresh, setWriteNeedsRefresh] = useState(false);
  const [sourceSuccess, setSourceSuccess] = useState('');
  const [sourceError, setSourceError] = useState('');
  const [message, setMessage] = useState('');
  const [refreshing, setRefreshing] = useState(true);
  const [workspaceLoaded, setWorkspaceLoaded] = useState(false);
  const [workspaceError, setWorkspaceError] = useState(false);
  const refreshInFlight = useRef(false);
  const workspaceSession = useRef<WorkspaceSession | null>(null);
  const [question, setQuestion] = useState('');
  const [context, setContext] = useState('');
  useUnsavedChanges(Boolean(question.trim() || context.trim()));
  const [contextResetConfirm, setContextResetConfirm] = useState(false);
  const [contextActionNotice, setContextActionNotice] = useState('');
  const [citationMode, setCitationMode] = useState(false);
  const research = useResearch();
  const { answer, error: researchError, label: answerLabel, loading: researching } = research;
  const workspaceWriteBlocked = !canStartWorkspaceWrite({
    loaded: workspaceLoaded, refreshing, writing: savingSource || savingBriefing || removingSource || sourceTextBusy || removingBriefing,
    pendingRemoval: !!pendingRemovalId || !!pendingBriefingRemovalId, needsRefresh: writeNeedsRefresh
  });

  const loadWorkspace = useCallback(async () => {
    if (refreshInFlight.current || workspaceWriteInFlight.current) return;
    await workspaceSession.current?.load(API);
  }, []);

  useEffect(() => {
    // A new owner on every effect setup also supports React's development replay.
    const session = createWorkspaceSession(state => {
      refreshInFlight.current = state.loading;
      setRefreshing(state.loading);
      setWorkspaceError(state.failed);
      if (state.loading) setMessage('');
      if (state.snapshot) {
        setSources(state.snapshot.sources);
        setBriefings(state.snapshot.briefings);
        setWorkspaceLoaded(true);
        writeNeedsRefreshRef.current=false;
        setWriteNeedsRefresh(false);
        setBriefingRemovalNeedsRefresh(false);
        setMessage('Workspace records refreshed. Briefing drafts are saved in the database; generation and delivery are not implemented.');
      }
    });
    workspaceSession.current = session;
    void session.load(API);
    return () => {
      session.dispose();
      if (workspaceSession.current === session) {
        workspaceSession.current = null;
        refreshInFlight.current = false;
      }
    };
  }, []);

  async function addBriefing(e: FormEvent) {
    e.preventDefault();
    if (!canStartWorkspaceWrite({ loaded: workspaceLoaded, refreshing: refreshInFlight.current,
      writing: workspaceWriteInFlight.current, pendingRemoval: !!pendingRemovalId || !!pendingBriefingRemovalId, needsRefresh: writeNeedsRefreshRef.current })) return;
    workspaceWriteInFlight.current = true;
    setSavingBriefing(true);
    setBriefingSuccess('');
    setBriefingError('');
    try {
      const draft = await saveBriefing(briefingTitle, briefingTopic, briefingTime, API);
      setBriefings(current => [draft, ...current.filter(item => item.id !== draft.id)]);
      setBriefingSuccess(`Saved draft “${draft.title}”. It is not scheduled for generation or delivery.`);
      setBriefingTitle('');
      setBriefingTopic('');
    } catch (error) {
      markUnconfirmedWrite(error);
      setBriefingError(error instanceof Error ? error.message : 'Could not confirm the draft save. Refresh before retrying.');
    } finally {
      workspaceWriteInFlight.current = false;
      setSavingBriefing(false);
    }
  }

  async function addSource(e: FormEvent) {
    e.preventDefault();
    if (!canStartWorkspaceWrite({ loaded: workspaceLoaded, refreshing: refreshInFlight.current,
      writing: workspaceWriteInFlight.current, pendingRemoval: !!pendingRemovalId || !!pendingBriefingRemovalId, needsRefresh: writeNeedsRefreshRef.current })) return;
    workspaceWriteInFlight.current = true;
    setSavingSource(true);
    setSourceError('');
    setSourceSuccess('');
    try {
      const createdSource = await saveSource(name, url, API);
      setSources(current => [...current, createdSource]);
      setSourceSuccess(`Saved ${createdSource.name}. Feed ingestion and indexing are not implemented yet.`);
      setName('');
      setUrl('');
    } catch (error) {
      markUnconfirmedWrite(error);
      setSourceError(error instanceof Error ? error.message : 'Could not save this source.');
    } finally {
      workspaceWriteInFlight.current = false;
      setSavingSource(false);
    }
  }

  async function removeSource(source: Source) {
    if (writeNeedsRefreshRef.current || workspaceWriteInFlight.current || refreshInFlight.current || pendingBriefingRemovalId || pendingRemovalId !== source.id || !sourceRemovalAcknowledged) return;
    workspaceWriteInFlight.current = true;
    setRemovingSource(true);
    setSourceError('');
    setSourceSuccess('');
    try {
      const result = await deleteSource(source.id, API);
      setSources(current => current.filter(item => item.id !== source.id));
      setSourceSuccess(result.alreadyAbsent ? `${source.name} was already absent from the API. The list is updated.` : `Removed ${source.name} and any saved source text. Briefing drafts were not removed.`);
    } catch (error) {
      markUnconfirmedWrite(error);
      setSourceError(error instanceof Error ? error.message : 'Could not confirm removal. Refresh the workspace.');
    } finally {
      workspaceWriteInFlight.current = false;
      setRemovingSource(false);
      setPendingRemovalId('');
      setSourceRemovalAcknowledged(false);
      document.getElementById('sources-title')?.focus();
    }
  }

  async function askResearch(e: FormEvent) {
    e.preventDefault();
    setContextResetConfirm(false);setContextActionNotice('');
    await research.run(question, AI, context, citationMode);
  }

  async function removeBriefing(briefing:Briefing) {
    if(!workspaceLoaded || writeNeedsRefreshRef.current || workspaceWriteInFlight.current || refreshInFlight.current || pendingRemovalId
      || briefingRemovalNeedsRefresh || pendingBriefingRemovalId!==briefing.id) return;
    workspaceWriteInFlight.current=true;setRemovingBriefing(true);setBriefingError('');setBriefingSuccess('');
    try{
      const result=await deleteBriefing(briefing.id,API);
      setBriefings(current=>current.filter(item=>item.id!==briefing.id));
      setBriefingSuccess(result.alreadyAbsent?`Draft “${briefing.title}” was already absent. The list is updated.`:`Removed draft “${briefing.title}”. Sources and saved source text were not removed.`);
    }catch(error){
      setBriefingRemovalNeedsRefresh(true);
      setBriefingError(error instanceof Error?error.message:'Could not confirm removal. Refresh the workspace.');
    }finally{
      workspaceWriteInFlight.current=false;setRemovingBriefing(false);setPendingBriefingRemovalId('');
      requestAnimationFrame(()=>document.getElementById('briefings-title')?.focus());
    }
  }

  function useTextInResearch(text:string, name:string) {
    if (researching || (context.trim() && context !== text)) return false;
    setContext(text);setCitationMode(true);
    setContextResetConfirm(false);setContextActionNotice('');
    setMessage('Loaded user-supplied saved text for '+name+'. No feed URL was fetched.');
    requestAnimationFrame(() => {const details=document.getElementById('research-context')?.closest('details');if(details)details.open=true;document.getElementById('research-question')?.focus();});
    return true;
  }

  function clearResearchContext() {
    if(researching || !context.trim()){setContextResetConfirm(false);return;}
    setContext('');setCitationMode(false);setContextResetConfirm(false);
    setContextActionNotice('Research context cleared locally. Saved sources and the previous answer are unchanged.');
    requestAnimationFrame(()=>document.getElementById('research-context')?.focus());
  }

  function markUnconfirmedWrite(error:unknown) {
    if(error instanceof UnconfirmedWorkspaceWrite){
      // Set the synchronous latch before finally releases the in-flight write.
      writeNeedsRefreshRef.current=true;setWriteNeedsRefresh(true);
    }
  }

  return <main className="workspace">
    <a className="skip-link" href="#overview">Skip to workspace content</a>
    <header className="workspace-nav"><a className="brand" href="/" aria-label="SignalDesk home"><span className="brand-mark" aria-hidden="true">S</span> SignalDesk</a><div className="workspace-actions"><button className="refresh-button" onClick={loadWorkspace} disabled={refreshing || savingSource || savingBriefing || removingSource || sourceTextBusy || removingBriefing || !!pendingRemovalId || !!pendingBriefingRemovalId} aria-label="Refresh workspace data">{refreshing ? 'Refreshing…' : '↻ Refresh'}</button><div className="workspace-user"><span className="avatar" aria-hidden="true">GM</span> Gaurav Mahale <a href="/">Home</a></div></div></header>
    <div className="workspace-body">
      <aside aria-label="Workspace navigation"><div className="aside-label">WORKSPACE</div><WorkspaceNavigation /><div className="aside-footer">Prototype workspace</div></aside>
      <section id="overview" className="dashboard" tabIndex={-1} aria-label="Workspace overview">
        <div className="dash-heading"><div><div className="section-kicker">RESEARCH WORKSPACE PROTOTYPE</div><h1>Welcome, Gaurav.</h1><p>Save source metadata, inspect briefing records and try the AI service.</p></div><a className="primary" href="#chat">Ask SignalDesk</a></div>
        <WorkspaceStatus loading={refreshing} loaded={workspaceLoaded} failed={workspaceError}
          busy={savingSource || savingBriefing || removingSource || sourceTextBusy || removingBriefing || !!pendingRemovalId || !!pendingBriefingRemovalId}
          onRetry={() => { void loadWorkspace(); requestAnimationFrame(() => document.getElementById('overview')?.focus()); }} />
        <UnconfirmedWriteNotice needsRefresh={writeNeedsRefresh}
          busy={refreshing || savingSource || savingBriefing || removingSource || sourceTextBusy || removingBriefing || !!pendingRemovalId || !!pendingBriefingRemovalId}
          onRefresh={() => {void loadWorkspace().then(()=>document.getElementById('overview')?.focus());}} />
        <div className="stats" aria-busy={refreshing}><div><span>Saved sources</span><strong>{workspaceLoaded ? sources.length : refreshing ? <><span className="workspace-skeleton-bar" aria-hidden="true" /><span className="sr-only">Loading sources…</span></> : 'Not loaded'}</strong><small>{workspaceLoaded && workspaceError ? 'Last loaded records; refresh failed' : 'Metadata only; not indexed'}</small></div><div><span>Briefing records</span><strong>{workspaceLoaded ? briefings.length : refreshing ? <><span className="workspace-skeleton-bar" aria-hidden="true" /><span className="sr-only">Loading briefings…</span></> : 'Not loaded'}</strong><small>{workspaceLoaded && workspaceError ? 'Last loaded records; refresh failed' : 'Database-backed draft configurations'}</small></div><div><span>Evidence coverage</span><strong>Not measured</strong><small>Citation retrieval is not implemented</small></div></div>
        <div className="dash-grid">
          <div id="briefings" className="panel">
            <div className="panel-head"><div><div className="panel-label">BRIEFING RECORDS</div><h2 id="briefings-title" tabIndex={-1}>Saved briefing drafts</h2></div><span className="chip">DRAFTS</span></div>
            {briefings.length ? <BriefingList briefings={briefings} pendingRemovalId={pendingBriefingRemovalId}
              busy={!workspaceLoaded || writeNeedsRefresh || refreshing || savingSource || savingBriefing || removingSource || sourceTextBusy || removingBriefing || !!pendingRemovalId || briefingRemovalNeedsRefresh}
              onRequestRemoval={briefing=>{setPendingBriefingRemovalId(briefing.id);setBriefingError('');setBriefingSuccess('');}}
              onConfirmRemoval={removeBriefing}
              onCancelRemoval={()=>{const id=pendingBriefingRemovalId;setPendingBriefingRemovalId('');requestAnimationFrame(()=>document.getElementById('remove-briefing-'+id)?.focus());}} />
              : <div className="empty-state">{refreshing ? 'Loading briefing records…' : !workspaceLoaded ? 'Briefing records have not loaded. Use Refresh to try again.' : 'No saved briefing drafts yet.'}</div>}
            {briefingRemovalNeedsRefresh&&<p className="field-help" role="status">Draft removal needs a fresh workspace snapshot. Use Refresh before trying another removal.</p>}
            <form className="briefing-form" onSubmit={addBriefing} aria-label="Create a briefing draft" aria-busy={savingBriefing} aria-describedby="briefing-draft-help">
              <p className="field-help" id="briefing-draft-help">Save a configuration only. Generation, scheduling and delivery are not implemented. Load the workspace before saving.</p>
              <fieldset disabled={workspaceWriteBlocked}>
                <legend className="sr-only">Briefing draft details</legend>
                <label className="form-label" htmlFor="briefing-title">Draft title</label>
                <input id="briefing-title" value={briefingTitle} onChange={event => setBriefingTitle(event.target.value)} required maxLength={200} />
                <label className="form-label" htmlFor="briefing-topic">Topic</label>
                <input id="briefing-topic" value={briefingTopic} onChange={event => setBriefingTopic(event.target.value)} required maxLength={200} />
                <label className="form-label" htmlFor="briefing-time">Requested time (draft only)</label>
                <input id="briefing-time" type="time" value={briefingTime} onChange={event => setBriefingTime(event.target.value)} required />
                <button type="submit">{savingBriefing ? 'Saving draft…' : 'Save briefing draft'}</button>
              </fieldset>
            </form>
            {savingBriefing && <p role="status">Saving briefing draft…</p>}
            {briefingSuccess && <p className="form-message" role="status">{briefingSuccess}</p>}
            {briefingError && <p className="research-error" role="alert">{briefingError}</p>}
          </div>
          <div id="sources" className="panel"><div className="panel-head"><div><div className="panel-label">SOURCE LIBRARY</div><h2 id="sources-title" tabIndex={-1}>Saved sources</h2></div><span className="count" aria-label={`${sources.length} saved sources`}>{sources.length}</span></div><SearchableSourceList sources={sources} pendingRemovalId={pendingRemovalId} removalAcknowledged={sourceRemovalAcknowledged} onAcknowledgeRemoval={setSourceRemovalAcknowledged} busy={writeNeedsRefresh || savingSource || savingBriefing || removingSource || sourceTextBusy || removingBriefing || !!pendingBriefingRemovalId || refreshing} onRequestRemoval={source => { setSourceRemovalAcknowledged(false);setPendingRemovalId(source.id); setSourceError(''); setSourceSuccess(''); }} onConfirmRemoval={removeSource} onCancelRemoval={() => { const id = pendingRemovalId;setSourceRemovalAcknowledged(false); setPendingRemovalId(''); requestAnimationFrame(() => document.getElementById(`remove-source-${id}`)?.focus()); }} /><form className="add-source" onSubmit={addSource} aria-label="Save a source" aria-busy={savingSource}><label className="form-label" htmlFor="source-name">Source name</label><input id="source-name" value={name} onChange={e => setName(e.target.value)} placeholder="For example: Technology news" required maxLength={255} disabled={workspaceWriteBlocked} /><label className="form-label" htmlFor="source-url">RSS feed URL</label><input id="source-url" type="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://example.org/feed.xml" aria-describedby="source-url-help" required maxLength={1000} disabled={workspaceWriteBlocked} /><p className="field-help" id="source-url-help">Use an HTTP or HTTPS feed URL without login details. Saving stores metadata only. Load the workspace before saving.</p><button type="submit" disabled={workspaceWriteBlocked}>{savingSource ? 'Saving…' : 'Save source'}</button></form>{savingSource && <p role="status">Saving source metadata…</p>}{sourceSuccess && <p className="form-message" role="status">{sourceSuccess}</p>}{sourceError && <p className="research-error" role="alert">{sourceError}</p>}{message && <p className="form-message" role="status" aria-live="polite">{message}</p>}</div>
        </div>
        <SourceRenameForm sources={sources} api={API}
          disabled={writeNeedsRefresh || !workspaceLoaded || refreshing || savingSource || savingBriefing || removingSource || removingBriefing || sourceTextBusy || !!pendingRemovalId || !!pendingBriefingRemovalId}
          canStart={() => canStartWorkspaceWrite({loaded:workspaceLoaded,refreshing:refreshInFlight.current,writing:workspaceWriteInFlight.current,needsRefresh:writeNeedsRefreshRef.current,pendingRemoval:!!pendingRemovalId || !!pendingBriefingRemovalId})}
          onBusyChange={busy => {workspaceWriteInFlight.current=busy;setSourceTextBusy(busy);}}
          onSaved={saved => {setSources(current=>current.map(source=>source.id===saved.id?saved:source));setSourceSuccess('Renamed '+saved.name+'. Saved text and URL are unchanged.');}}
          onFailure={markUnconfirmedWrite} />
        <SourceTextEditor sources={sources} api={API} disabled={writeNeedsRefresh || !workspaceLoaded || refreshing || savingSource || savingBriefing || removingSource || removingBriefing || sourceTextBusy || !!pendingRemovalId || !!pendingBriefingRemovalId}
          canStart={() => canStartWorkspaceWrite({loaded:workspaceLoaded,refreshing:refreshInFlight.current,writing:workspaceWriteInFlight.current,needsRefresh:writeNeedsRefreshRef.current,pendingRemoval:!!pendingRemovalId || !!pendingBriefingRemovalId})}
          onBusyChange={busy => {workspaceWriteInFlight.current=busy;setSourceTextBusy(busy);}}
          onUse={useTextInResearch} />
        <SavedTextSearch api={API} disabled={workspaceWriteBlocked} onUse={useTextInResearch} />
        <AIStatusCheck base={AI} />
        <div id="chat" className="chat-banner"><div><span className="chat-spark" aria-hidden="true">✦</span><strong>Ask SignalDesk</strong><p>Optionally paste source context below. It is caller-supplied text, not retrieved or citation-verified evidence.</p></div><form className="workspace-chat" onSubmit={askResearch} aria-label="Research question" aria-busy={researching}><label className="sr-only" htmlFor="research-question">Research question</label><input id="research-question" value={question} onChange={e => setQuestion(e.target.value)} placeholder="Ask a research question..." required minLength={3} maxLength={500} disabled={researching} /><button type="submit" disabled={researching}>{researching ? 'Researching…' : 'Run research'}</button></form></div>
        <details className="context-editor"><summary>Optional source context</summary><label className="form-label" htmlFor="research-context">Paste text to use with your question</label><textarea id="research-context" value={context} onChange={event => {setContext(event.target.value);setContextResetConfirm(false);setContextActionNotice('');}} maxLength={12000} disabled={researching} aria-describedby="research-context-help" /><p id="research-context-help" className="field-help">{context.length}/12,000 characters. This text is sent to the AI service; do not paste secrets or personal data. With a configured model key, it may be sent to the model provider. No key means demo mode.</p><label className="citation-option" htmlFor="require-context-quotes"><input id="require-context-quotes" type="checkbox" checked={citationMode} onChange={event => setCitationMode(event.target.checked)} disabled={researching || !context.trim()} aria-describedby="context-quotes-help" />Require exact quoted excerpts</label><p id="context-quotes-help" className="field-help">Optional: validate passage IDs and verbatim quotes from this text. Claim support is not verified. Uses the same model request, not a separate verification call; token usage may differ.</p><ResearchContextReset hasContext={Boolean(context.trim())} confirming={contextResetConfirm} busy={researching} onRequest={()=>setContextResetConfirm(true)} onConfirm={clearResearchContext} onCancel={()=>{setContextResetConfirm(false);requestAnimationFrame(()=>document.getElementById('clear-research-context')?.focus());}} />{contextActionNotice&&<p role="status">{contextActionNotice}</p>}</details>
        {researching && <div className="research-pending"><p role="status">Waiting for the AI service…</p><button className="research-cancel" type="button" onClick={() => { research.cancel(); requestAnimationFrame(() => document.getElementById('research-question')?.focus()); }} aria-label="Cancel research request">Cancel research</button></div>}{research.notice && <p role="status">{research.notice}</p>}
        {researchError && <p className="research-error" role="alert">{researchError}</p>}
        {answer && <div className="research-result" role="status" aria-live="polite"><div className="panel-label">{answerLabel}</div><ResearchSubmission submission={research.submission} /><p>{answer}</p><ContextCitations citations={research.citations} /><ResearchUsage usage={research.tokenUsage} /><CopyAnswer key={`${answerLabel}:${answer}`} answer={answer} label={answerLabel} citations={research.citations} /></div>}
      </section>
    </div>
    <SiteFooter />
  </main>;
}













