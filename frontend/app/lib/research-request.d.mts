import type { TokenUsage } from './token-usage.mjs';
import type { ContextCitation } from './context-citations.mjs';
export type ResearchResult = { answer: string; label: string; tokenUsage?: TokenUsage; citations?: ContextCitation[] };
export function requestResearch(question: string, baseUrl: string, fetcher?: typeof fetch, context?: string, signal?: AbortSignal, citationMode?: boolean): Promise<ResearchResult>;



