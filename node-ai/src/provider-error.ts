type FailureKind = 'access' | 'request' | 'quota' | 'timeout' | 'output' | 'unavailable';

/** Carries only a controlled category; never copy an upstream body or message here. */
export class ProviderFailure extends Error {
  constructor(readonly kind: FailureKind, safeDiagnostic: string) {
    super(safeDiagnostic);
    this.name = 'ProviderFailure';
  }
}

export function failureKindForStatus(status: number): FailureKind {
  if (status === 401 || status === 403) return 'access';
  if (status === 400 || status === 404 || status === 422) return 'request';
  if (status === 429) return 'quota';
  if (status === 408 || status === 504) return 'timeout';
  return 'unavailable';
}

const failures = {
  access: { status: 502, error: 'The AI provider denied access. Check the server-side credentials and permissions.', code: 'AI_PROVIDER_ACCESS_DENIED' },
  request: { status: 502, error: 'The AI provider rejected this request. Check the server-side model settings.', code: 'AI_PROVIDER_REQUEST_REJECTED' },
  quota: { status: 503, error: 'The AI provider usage allowance is unavailable. Wait for quota to reset or review the free-tier limits.', code: 'AI_PROVIDER_QUOTA_EXHAUSTED' },
  timeout: { status: 504, error: 'The AI provider timed out. Please try again later.', code: 'AI_PROVIDER_TIMEOUT' },
  output: { status: 502, error: 'The AI provider returned no usable complete answer. Try a shorter question or clearer source context.', code: 'AI_PROVIDER_OUTPUT_UNUSABLE' },
  unavailable: { status: 502, error: 'AI provider unavailable', code: 'AI_PROVIDER_UNAVAILABLE' }
} as const;

/** Also handles OpenAI SDK status/name fields, without reading private exception text. */
export function publicProviderFailure(error: unknown) {
  let kind: FailureKind = 'unavailable';
  if (error instanceof ProviderFailure) kind = error.kind;
  else if (error && typeof error === 'object') {
    const metadata = error as { status?: unknown; name?: unknown };
    if (typeof metadata.status === 'number' && Number.isInteger(metadata.status)) {
      kind = failureKindForStatus(metadata.status);
    } else if (typeof metadata.name === 'string' && ['TimeoutError', 'AbortError', 'APIConnectionTimeoutError'].includes(metadata.name)) {
      kind = 'timeout';
    }
  }
  const { status, ...body } = failures[kind];
  return { status, body };
}
