import type { TokenUsage } from './token-usage.mjs';
export type ResearchResult = { answer: string; label: string; tokenUsage?: TokenUsage };
export function requestResearch(question: string, baseUrl: string, fetcher?: typeof fetch, context?: string, signal?: AbortSignal): Promise<ResearchResult>;


