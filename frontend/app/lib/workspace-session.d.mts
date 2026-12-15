import type { WorkspaceSnapshot } from './workspace-request.mjs';
export type WorkspaceReadState = { loading: boolean; failed: boolean; snapshot?: WorkspaceSnapshot };
export type WorkspaceSession = { load(baseUrl: string): Promise<void>; dispose(): void };
export function createWorkspaceSession(
  onChange: (state: WorkspaceReadState) => void,
  read?: (baseUrl: string, signal: AbortSignal) => Promise<WorkspaceSnapshot>
): WorkspaceSession;
