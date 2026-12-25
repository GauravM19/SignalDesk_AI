import type {Metadata} from 'next';
import WorkspacePageShell from '../components/WorkspacePageShell';
import ResearchWorkspace from './ResearchWorkspace';
export const metadata:Metadata={title:'Research',description:'Ask questions about text you provide, review quoted excerpts and inspect available AI usage counts.'};
export default function ResearchPage(){
 return <WorkspacePageShell active="/research" title="Research" description="A focused space to ask, inspect and follow up. You choose what context to send.">
  <ResearchWorkspace />
 </WorkspacePageShell>;
}
