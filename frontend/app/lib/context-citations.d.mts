export type ContextCitation = { id: string; quote: string };
export function citationRows(value: unknown): ContextCitation[] | null;
export function readContextCitations(value: unknown, context: string): ContextCitation[] | null;
