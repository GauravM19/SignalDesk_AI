import type { SavedSource } from './source-request.mjs';
export type BriefingRecord = { id: string; title: string; topic: string; summary: string; deliveryTime: string; status: string };
export type WorkspaceSnapshot = { sources: SavedSource[]; briefings: BriefingRecord[] };
export function fetchWorkspace(baseUrl: string, fetcher?: typeof fetch, signal?: AbortSignal): Promise<WorkspaceSnapshot>;


