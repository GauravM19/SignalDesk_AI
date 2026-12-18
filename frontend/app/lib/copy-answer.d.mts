import type { ContextCitation } from './context-citations.mjs';
export function formatResearchCopy(answer: string, label: string, citations?: ContextCitation[]): string;
export function copyAnswer(answer: string, writeText?: (text: string) => Promise<void>): Promise<void>;

