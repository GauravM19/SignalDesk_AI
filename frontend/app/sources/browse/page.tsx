import type {Metadata} from 'next';
import WorkspacePageShell from '../../components/WorkspacePageShell';
import SourceBrowser from './SourceBrowser';
export const metadata:Metadata={title:'Browse sources',description:'Browse saved source metadata in bounded pages. Loaded counts are not totals; no feed contents are fetched.'};
export default function BrowseSourcesPage(){
 return <WorkspacePageShell active="/sources" title="Browse sources in pages" description="Load a small metadata page at a time, without fetching the complete source or briefing lists."><SourceBrowser /></WorkspacePageShell>;
}
