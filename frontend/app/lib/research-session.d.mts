import type { TokenUsage } from './token-usage.mjs';
import type { ContextCitation } from './context-citations.mjs';
import type { ResearchResult } from './research-request.mjs';
import type {ResearchSubmissionRecord} from './research-submission.mjs';
export type ResearchState = { loading: boolean; answer: string; label: string; error: string; notice: string; tokenUsage: TokenUsage | null; citations: ContextCitation[]; submission:ResearchSubmissionRecord|null };
export type ResearchSession = {
  run(question: string, baseUrl: string, context?: string, citationMode?: boolean): Promise<void>;
  cancel(): void;
  dispose(): void;
};
export const initialResearchState: ResearchState;
export function createResearchSession(
  onChange: (state: ResearchState) => void,
  request?: (question: string, baseUrl: string, context: string, signal: AbortSignal, citationMode?: boolean) => Promise<ResearchResult>
): ResearchSession;



