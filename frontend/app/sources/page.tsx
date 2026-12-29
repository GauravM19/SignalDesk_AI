import type {Metadata} from 'next';
import WorkspacePageShell from '../components/WorkspacePageShell';
import SourceWorkspace from './SourceWorkspace';

export const metadata:Metadata={title:'Sources',description:'Find, create, rename and remove saved source metadata. No feed fetching or indexing is performed.'};
export default function SourcesPage(){
 return <WorkspacePageShell active="/sources" title="Source library" description="Manage the sources you want to follow. Saved metadata is not fetched or indexed content."><SourceWorkspace /></WorkspacePageShell>;
}
