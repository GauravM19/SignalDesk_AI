'use client';

import { useRef, useState } from 'react';
import { copyAnswer } from '../lib/copy-answer.mjs';

export default function CopyAnswer({ answer, label }: { answer: string; label: string }) {
  const [copying, setCopying] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  async function copy() {
    if (inFlight.current) return;
    inFlight.current = true;
    setCopying(true); setMessage(''); setError('');
    try {
      const write = navigator.clipboard?.writeText?.bind(navigator.clipboard);
      await copyAnswer(`${label}\n\n${answer}`, write);
      setMessage('Answer and evidence-status label copied.');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not copy. Please copy the answer manually.');
    } finally { inFlight.current = false; setCopying(false); }
  }
  return <div className="answer-copy">
    <button type="button" disabled={copying} onClick={copy}>{copying ? 'Copying…' : 'Copy answer'}</button>
    {message && <p role="status">{message}</p>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
