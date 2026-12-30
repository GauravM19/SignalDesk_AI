import { fetchWorkspace } from './workspace-request.mjs';

/** One atomic, read-only refresh per mounted workspace. Never retries writes. */
export function createReadSession(onChange,read) {
  let controller = null;
  let disposed = false;
  return {
    async load(baseUrl) {
      if (disposed || controller) return;
      const active = new AbortController();
      controller = active;
      onChange({ loading: true, failed: false });
      try {
        const snapshot = await read(baseUrl, active.signal);
        if (!disposed && !active.signal.aborted) onChange({ loading: false, failed: false, snapshot });
      } catch {
        // Retain the last complete snapshot; never publish exception text.
        if (!disposed && !active.signal.aborted) onChange({ loading: false, failed: true });
      } finally {
        if (controller === active) controller = null;
      }
    },
    dispose() {
      disposed = true;
      controller?.abort();
      controller = null;
    }
  };
}

export function createWorkspaceSession(onChange,read=(base,signal)=>fetchWorkspace(base,undefined,signal)){
  return createReadSession(onChange,read);
}

