import { UnconfirmedWorkspaceWrite } from './workspace-write-error.mjs';

/** Do not retry destructive requests automatically or infer success from a network failure. */
export async function deleteSource(id, baseUrl, fetcher = fetch) {
  if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw new Error('This source has an invalid ID. Refresh the workspace before trying again.');
  }
  let response;
  try {
    response = await fetcher(`${baseUrl.replace(/\/$/, '')}/api/sources/${id}`, {
      method: 'DELETE', signal: AbortSignal.timeout(15000)
    });
  } catch {
    throw new UnconfirmedWorkspaceWrite('Could not confirm removal. Refresh the workspace to check whether the source still exists before trying again.');
  }
  if (response.status === 204) return { alreadyAbsent: false };
  if (response.status === 404) return { alreadyAbsent: true };
  throw new UnconfirmedWorkspaceWrite('The API did not confirm removal. The record is still shown here; refresh before trying again.');
}

