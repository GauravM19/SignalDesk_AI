import type {Metadata} from 'next';
import WorkspacePageShell from '../components/WorkspacePageShell';
import APIStatusCheck from '../components/APIStatusCheck';
import AIStatusCheck from '../components/AIStatusCheck';
export const metadata:Metadata={title:'Settings & connections',description:'Check SignalDesk service connections and understand private configuration, model modes and local setup limits.'};
const API=process.env.NEXT_PUBLIC_API_URL||'http://localhost:8080';
const AI=process.env.NEXT_PUBLIC_AI_URL||'http://localhost:4000';
export default function SettingsPage(){
 return <WorkspacePageShell active="/settings" title="Settings & connections" description="Check your local services and understand where configuration belongs. No keys are entered or saved in the browser.">
  <div className="workspace-page-grid">
   <section className="workspace-page-card" aria-labelledby="connection-settings-title"><h2 id="connection-settings-title">Connection checks</h2>
    <p className="field-help">Checks run only when requested. Success is not proof of provider quota, working database queries or production readiness.</p>
    <APIStatusCheck base={API} /><AIStatusCheck base={AI} />
   </section>
   <aside className="workspace-page-card workspace-page-guide" aria-labelledby="private-settings-title"><h2 id="private-settings-title">Private configuration</h2>
    <p>Edit the existing private root <code>.env</code> locally. Do not paste API keys here, into research context or into GitHub.</p>
    <dl><dt>Demo mode</dt><dd><code>AI_PROVIDER=demo</code> avoids provider calls. Demo answers are not evidence-backed.</dd><dt>Gemini</dt><dd>Set the provider, API key and a model available to your account on the server. Free quota is not guaranteed.</dd><dt>OpenAI</dt><dd>Use only with your own authorised API access. A ChatGPT subscription does not establish API allowance.</dd></dl>
    <p>After changing provider settings, recreate the Node service. After changing browser API origins, rebuild the frontend. This page does not save configuration or restart containers.</p>
    <a href="https://github.com/GauravM19/SignalDesk_AI/blob/main/docs/llm-providers.md">Read the provider setup guide</a>
   </aside>
   <section className="workspace-page-card workspace-page-guide" aria-labelledby="local-setup-title"><h2 id="local-setup-title">Local setup & limits</h2>
    <p>If port 8080 is occupied, set <code>JAVA_API_HOST_PORT=8081</code> and leave <code>NEXT_PUBLIC_API_URL</code> empty in the private root environment file. Clear or update an old explicit origin, then rebuild Java and the frontend. Java stays on port 8080 inside Docker.</p>
    <p>Services are bound to localhost. Public hosting requires authentication, workspace ownership, usage controls and deployment checks. Do not expose unauthenticated write APIs or model access.</p>
    <a href="https://github.com/GauravM19/SignalDesk_AI/blob/main/docs/local-network.md">Read local networking and port recovery</a>
   </section>
   <section className="workspace-page-card workspace-page-guide" aria-labelledby="data-settings-title"><h2 id="data-settings-title">Where your work lives</h2>
    <ul><li>Source metadata, manually supplied text and briefing drafts are API/database records.</li><li>Research questions, context and answers are page-session data, not saved conversations.</li><li>No RSS ingestion, automatic semantic retrieval or briefing delivery is implemented.</li></ul>
    <p>Copy unsaved material before leaving a page. Browser navigation warnings are best effort, not backup or autosave.</p>
   </section>
  </div>
 </WorkspacePageShell>;
}
