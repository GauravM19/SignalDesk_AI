import type {ReactNode} from 'react';
import SiteFooter from './SiteFooter';

const pages=[['/dashboard','Overview'],['/sources','Sources'],['/research','Research'],['/briefings','Briefings'],['/settings','Settings']];
export default function WorkspacePageShell({active,title,description,children}:{active:string;title:string;description:string;children:ReactNode}){
 return <div className="workspace-page">
  <a className="skip-link" href="#workspace-page-content">Skip to page content</a>
  <header className="workspace-page-header"><a className="workspace-page-brand" href="/">SignalDesk<span>Research workspace</span></a>
   <nav aria-label="Workspace pages">{pages.map(([href,label])=><a key={href} href={href} aria-current={active===href?'page':undefined}>{label}</a>)}</nav>
  </header>
  <main id="workspace-page-content" tabIndex={-1} className="workspace-page-content">
   <header className="workspace-page-intro"><p className="workspace-eyebrow">Your workspace</p><h1>{title}</h1><p>{description}</p></header>
   {children}
  </main><SiteFooter />
 </div>;
}
