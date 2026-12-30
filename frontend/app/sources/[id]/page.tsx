import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import WorkspacePageShell from '../../components/WorkspacePageShell';
import SourceDetail from './SourceDetail';

export const metadata:Metadata={title:'Source details',description:'Review one saved source and manage its manually supplied text. No feed ingestion or verified provenance is implied.'};
export default async function SourceDetailPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 if(id.length!==36||!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id))notFound();
 return <WorkspacePageShell active="/sources" title="Source details" description="Review metadata and edit text you supply. No feed URL is fetched."><SourceDetail key={id} id={id} /></WorkspacePageShell>;
}
