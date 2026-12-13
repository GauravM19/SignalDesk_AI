export function requestResearch(question: string, baseUrl: string, fetcher?: typeof fetch, context?: string, signal?: AbortSignal): Promise<{ answer: string; label: string }>;

