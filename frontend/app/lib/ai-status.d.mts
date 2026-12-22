export type AIServiceMode='demo'|'gemini'|'openai';
export function readAIStatus(base:string,fetcher?:typeof fetch,signal?:AbortSignal):Promise<{mode:AIServiceMode}>;
