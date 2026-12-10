import type {BriefingRecord} from './workspace-request.mjs';
export function saveBriefing(title:string, topic:string, time:string, baseUrl:string, fetcher?:typeof fetch):Promise<BriefingRecord>;
