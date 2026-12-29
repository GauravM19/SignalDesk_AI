import type {SavedSource} from './source-request.mjs';
export type SourceExport={filename:string;mimeType:string;text:string};
export function prepareSourceExport(sources:SavedSource[]):SourceExport;
export function downloadSourceExport(sources:SavedSource[],save?:(file:SourceExport)=>void|Promise<void>):Promise<void>;
