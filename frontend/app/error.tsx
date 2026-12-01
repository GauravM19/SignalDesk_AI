'use client';

import { PageError } from './components/PageError.mjs';

// Next.js supplies reset for this route boundary. Do not expose error details.
export default function ErrorBoundary({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <PageError onRetry={reset} />;
}
