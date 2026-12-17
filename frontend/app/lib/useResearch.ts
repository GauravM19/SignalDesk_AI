'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createResearchSession, initialResearchState, type ResearchSession } from './research-session.mjs';

export function useResearch() {
  const [state, setState] = useState(() => ({ ...initialResearchState }));
  const session = useRef<ResearchSession | null>(null);
  useEffect(() => () => { session.current?.dispose(); session.current = null; }, []);
  const run = useCallback((question: string, baseUrl: string, context = '', citationMode = false) => {
    session.current ??= createResearchSession(setState);
    return session.current.run(question, baseUrl, context, citationMode);
  }, []);
  const cancel = useCallback(() => session.current?.cancel(), []);
  return { ...state, run, cancel };
}

