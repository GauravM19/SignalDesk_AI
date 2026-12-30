import { UnconfirmedWorkspaceWrite } from './workspace-write-error.mjs';
import {sendWorkspaceWrite,discardWriteBody} from './workspace-write-response.mjs';

/** Do not retry destructive requests automatically or infer success from a network failure. */
export async function deleteSource(id, baseUrl, fetcher = fetch) {
  if (typeof id !== 'string' || id.length!==36 || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw new Error('This source has an invalid ID. Refresh the workspace before trying again.');
  }
  const {response}=await sendWorkspaceWrite(`${baseUrl.replace(/\/$/, '')}/api/sources/${id}`,{method:'DELETE'},fetcher,
    'Could not confirm removal. Refresh the workspace to check whether the source still exists before trying again.');
  discardWriteBody(response);
  if (response.status === 204) return { alreadyAbsent: false };
  if (response.status === 404) return { alreadyAbsent: true };
  throw new UnconfirmedWorkspaceWrite('The API did not confirm removal. The record is still shown here; refresh before trying again.');
}


