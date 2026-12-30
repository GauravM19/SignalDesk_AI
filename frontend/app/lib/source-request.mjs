import { UnconfirmedWorkspaceWrite } from './workspace-write-error.mjs';
import {sendWorkspaceWrite,readWriteConfirmation,discardWriteBody} from './workspace-write-response.mjs';

/** Save metadata only; this endpoint does not ingest or index a feed. */
export async function saveSource(name, url, baseUrl, fetcher = fetch) {
  if(typeof name!=='string'||typeof url!=='string')throw new Error('Enter a source name and HTTP or HTTPS feed URL.');
  const cleanName = name.trim();
  const cleanUrl = url.trim();
  if (!cleanName || cleanName.length > 255) throw new Error('Enter a source name between 1 and 255 characters.');
  if (!/^https?:\/\//i.test(cleanUrl) || /[\s\\]/.test(cleanUrl)) {
    throw new Error('Enter a valid HTTP or HTTPS feed URL.');
  }
  let parsed;
  try { parsed = new URL(cleanUrl); } catch { throw new Error('Enter a valid HTTP or HTTPS feed URL.'); }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password || cleanUrl.includes('#') || parsed.port === '0' || cleanUrl.length > 1000) {
    throw new Error('Use an HTTP or HTTPS URL without login details or fragments, up to 1000 characters.');
  }
  const {response,signal}=await sendWorkspaceWrite(`${baseUrl.replace(/\/$/, '')}/api/sources`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: cleanName, type: 'RSS', url: cleanUrl })
    },fetcher,'Could not confirm the save. Refresh the workspace before retrying to avoid a duplicate.');
  if(response.status!==201)discardWriteBody(response);
  if (response.status === 400) throw new Error('The API rejected this source. Check its name and URL.');
  if (response.status !== 201) throw new UnconfirmedWorkspaceWrite('The API could not confirm the save. Refresh before retrying.');
  const source=await readWriteConfirmation(response,signal,'The save response was unreadable. Refresh before retrying.');
  if (!source || typeof source.id !== 'string' || source.id.length!==36 || !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(source.id)
      || source.name !== cleanName || source.type !== 'RSS' || source.url !== cleanUrl || source.status !== 'READY') {
    throw new UnconfirmedWorkspaceWrite('The save response was incomplete. Refresh before retrying.');
  }
  // Publish only this UI's reviewed metadata, never arbitrary response fields.
  return {id:source.id,name:source.name,type:source.type,url:source.url,status:source.status};
}




