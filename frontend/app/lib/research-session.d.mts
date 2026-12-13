export type ResearchState = { loading: boolean; answer: string; label: string; error: string; notice: string };
export type ResearchSession = {
  run(question: string, baseUrl: string, context?: string): Promise<void>;
  cancel(): void;
  dispose(): void;
};
export const initialResearchState: ResearchState;
export function createResearchSession(
  onChange: (state: ResearchState) => void,
  request?: (question: string, baseUrl: string, context: string, signal: AbortSignal) => Promise<{ answer: string; label: string }>
): ResearchSession;
