import { requestResearch } from './research-request.mjs';
import {describeResearchSubmission} from './research-submission.mjs';

export const initialResearchState = { loading: false, answer: '', label: '', error: '', notice: '', tokenUsage: null, citations: [], submission: null };

/** Own one browser request at a time and prevent late responses overwriting a newer run. */
export function createResearchSession(onChange, request = (q, base, context, signal, citationMode) => requestResearch(q, base, undefined, context, signal, citationMode)) {
  let controller = null;
  let generation = 0;
  let disposed = false;
  const publish = state => { if (!disposed) onChange({ ...initialResearchState, ...state }); };
  return {
    async run(question, baseUrl, context = '', citationMode = false) {
      if (disposed || controller) return;
      const active = new AbortController();
      controller = active;
      const id = ++generation;
      const submission=describeResearchSubmission(question,context,citationMode);
      publish({ loading: true });
      try {
        const result = await request(question, baseUrl, context, active.signal, citationMode);
        if (id === generation && !disposed) publish({ answer: result.answer, label: result.label, tokenUsage: result.tokenUsage ?? null, citations: result.citations ?? [], submission });
      } catch (error) {
        if (id === generation && !disposed) publish({ error: error instanceof Error ? error.message : 'Research failed. Please try again.' });
      } finally {
        if (id === generation) controller = null;
      }
    },
    cancel() {
      if (!controller || disposed) return;
      generation++;
      controller.abort();
      controller = null;
      publish({ notice: 'Research cancelled. Your input is kept. The provider may still finish processing and use allowance.' });
    },
    dispose() {
      disposed = true;
      generation++;
      controller?.abort();
      controller = null;
    }
  };
}



