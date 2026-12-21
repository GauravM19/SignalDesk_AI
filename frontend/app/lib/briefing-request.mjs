import { UnconfirmedWorkspaceWrite } from './workspace-write-error.mjs';

/** Create a configuration, never claim generation or scheduling. No automatic POST retry. */
export async function saveBriefing(title, topic, time, baseUrl, fetcher = fetch) {
  if (typeof title !== 'string' || typeof topic !== 'string' || typeof time !== 'string') {
    throw new Error('Enter a title, topic and requested time.');
  }
  const cleanTitle = title.trim(), cleanTopic = topic.trim();
  if (!cleanTitle || cleanTitle.length > 200 || !cleanTopic || cleanTopic.length > 200) {
    throw new Error('Title and topic must each contain 1–200 characters.');
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('Use a requested time in HH:mm format.');
  let response;
  try {
    response = await fetcher(`${baseUrl.replace(/\/$/, '')}/api/briefings`, {
      method:'POST', headers:{'content-type':'application/json'},
      body:JSON.stringify({title:cleanTitle,topic:cleanTopic,time}),
      signal:AbortSignal.timeout(15000)
    });
  } catch {
    throw new UnconfirmedWorkspaceWrite('Could not confirm the draft save. Refresh the workspace before retrying to avoid a duplicate.');
  }
  if (response.status === 400) throw new Error('The API rejected this draft. Check the title, topic and requested time.');
  if (response.status !== 201) throw new UnconfirmedWorkspaceWrite('Could not confirm the draft save. Refresh before retrying.');
  let draft;
  try { draft = await response.json(); } catch { throw new UnconfirmedWorkspaceWrite('The draft response was unreadable. Refresh before retrying.'); }
  if (!draft || typeof draft.id !== 'string' || !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(draft.id)
      || ['title','topic','summary','deliveryTime','createdAt'].some(field=>typeof draft[field] !== 'string' || !draft[field].trim())
      || !Number.isFinite(Date.parse(draft.createdAt)) || draft.status !== 'DRAFT' || draft.generatedAt !== null
      || draft.title !== cleanTitle || draft.topic !== cleanTopic || draft.deliveryTime !== time) {
    throw new UnconfirmedWorkspaceWrite('The draft response was incomplete or unexpected. Refresh before retrying.');
  }
  return draft;
}

