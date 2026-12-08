export function requestResearch(question: string, baseUrl: string, fetcher?: typeof fetch, context?: string): Promise<{ answer: string; label: string }>;
