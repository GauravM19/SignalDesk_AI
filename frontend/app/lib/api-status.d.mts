export function readAPIStatus(base:string,fetcher?:typeof fetch,signal?:AbortSignal):Promise<{available:boolean}>;
