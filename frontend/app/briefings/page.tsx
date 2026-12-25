import type {Metadata} from 'next';
import WorkspacePageShell from '../components/WorkspacePageShell';
import BriefingWorkspace from './BriefingWorkspace';
export const metadata:Metadata={title:'Briefings',description:'Create, review and remove saved briefing draft configurations. Generation and delivery are not yet implemented.'};
export default function BriefingsPage(){
 return <WorkspacePageShell active="/briefings" title="Briefing drafts" description="Organise what you want to follow. These are saved plans, not generated or scheduled deliveries."><BriefingWorkspace /></WorkspacePageShell>;
}
