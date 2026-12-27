import type {ContextCitation} from './context-citations.mjs';
export type ResearchDownload={filename:string;mimeType:string;text:string};
export function prepareResearchDownload(answer:string,label:string,citations?:ContextCitation[]):ResearchDownload;
export function requestBrowserDownload(file:ResearchDownload,platform?:unknown):void;
export function downloadResearchAnswer(answer:string,label:string,citations?:ContextCitation[],save?:(file:ResearchDownload)=>void|Promise<void>):Promise<void>;
