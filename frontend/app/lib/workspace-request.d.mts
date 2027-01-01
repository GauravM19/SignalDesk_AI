import type { SavedSource } from './source-request.mjs';
export const MAX_WORKSPACE_LIST_BYTES:number;
export function readSourceRecords(rows:unknown):SavedSource[];
export type BriefingRecord = { id: string; title: string; topic: string; summary: string; deliveryTime: string; status: string };
export type WorkspaceSnapshot = { sources: SavedSource[]; briefings: BriefingRecord[] };
export function fetchSources(baseUrl:string,fetcher?:typeof fetch,signal?:AbortSignal):Promise<SavedSource[]>;
export function fetchSource(id:string,baseUrl:string,fetcher?:typeof fetch,signal?:AbortSignal):Promise<SavedSource|null>;
export function fetchBriefings(baseUrl:string,fetcher?:typeof fetch,signal?:AbortSignal):Promise<BriefingRecord[]>;
export function fetchWorkspace(baseUrl: string, fetcher?: typeof fetch, signal?: AbortSignal): Promise<WorkspaceSnapshot>;



