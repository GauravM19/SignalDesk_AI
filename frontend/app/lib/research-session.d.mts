import type { TokenUsage } from './token-usage.mjs';
import type { ResearchResult } from './research-request.mjs';
export type ResearchState = { loading: boolean; answer: string; label: string; error: string; notice: string; tokenUsage: TokenUsage | null };
export type ResearchSession = {
  run(question: string, baseUrl: string, context?: string): Promise<void>;
  cancel(): void;
  dispose(): void;
};
export const initialResearchState: ResearchState;
export function createResearchSession(
  onChange: (state: ResearchState) => void,
  request?: (question: string, baseUrl: string, context: string, signal: AbortSignal) => Promise<ResearchResult>
): ResearchSession;

