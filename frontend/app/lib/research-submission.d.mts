export type ResearchSubmissionRecord={question:string;contextCharacters:number;quotesRequested:boolean};
export function readResearchSubmission(value:unknown):ResearchSubmissionRecord|null;
export function describeResearchSubmission(question:string,context?:string,quotesRequested?:boolean):Readonly<ResearchSubmissionRecord>|null;
