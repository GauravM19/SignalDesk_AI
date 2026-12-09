# SignalDesk UI improvement tracker

Requested window: 24 November–3 December 2026. Target: two meaningful changes per day.
Each change must be verified; existing functionality and inapplicable items will not
be repackaged as fake fixes just to reach twenty commits.

| Item | Status |
| --- | --- |
| Remove horizontal scrolling | Layout shrink/wrap rules implemented; production build passed. Browser viewport verification remains pending. |
| Find broken links | Production-page audit checked 29 internal links across landing/dashboard including keyboard skip links; none broken. Audit runs in CI. |
| Mobile menu | Native disclosure supports Escape/selection focus restoration, outside-pointer and focus-out dismissal, listener cleanup, 44px+ targets and a bounded scrollable dropdown on short screens. Production HTML, handler logic and CSS contracts tested; browser interaction QA pending. |
| Favicon | Added lightweight branded SVG using Next.js icon discovery. Production HTTP test verifies both pages advertise it and the asset is served as SVG below 1 KB. |
| Page titles | Landing and dashboard now have distinct server-rendered titles with shared brand templating; production HTML tests prevent missing or duplicate titles. |
| Meta descriptions | Landing and dashboard now have distinct descriptions that describe current prototype functionality; exact production HTML checked. |
| Footer links | Shared landing/dashboard footer provides Home, Workspace, How it works and the real source repository; internal destinations verified by production link audit. |
| Custom 404 | Branded, responsive recovery page links to home/workspace. Production tests assert HTTP 404, noindex and all three recovery links on unknown top-level and nested URLs. Browser visual QA pending. |
| Copyright year | Footer derives the UTC year from the clock, refreshes after hydration and hourly for long-open sessions; production HTML checked against the current year. |
| Compressed images | Conditional; current pages have no content images to compress |
| Broken buttons | Research submits now prevent duplicate in-flight requests, disable submit while pending and enforce question bounds; other interactions/browser QA pending. |
| Success messages | Source save now confirms the actual returned name, clears fields only after a validated response and explicitly states metadata-only storage. Pending/duplicate-submit guard and separate alert on failure; request regressions covered. |
| Error messages | Research and source requests separate alerts from results and handle invalid responses/deadlines; workspace refresh failures retain prior records. Added a route render-error boundary with explicit retry/home/workspace recovery, no raw exception details, and a warning to verify uncertain saves. Render/callback tests pass; actual browser fault-injection QA pending. |
| Placeholder text | Removed invented source/evidence metrics, blanket health claims and unsupported integration/delivery promises. Landing distinguishes implemented metadata/API features from roadmap; dashboard uses actual list counts (including zero), explicit loading/error/stale states and unmeasured evidence. Briefings are now labelled database-backed drafts, not generated or delivered. |
| Unused navigation | All workspace links target real sections. Hash-aware current-section navigation and keyboard skip links implemented. Source records beyond the first five are reachable through native disclosure, with safe HTTP(S) feed links and explicit new-tab labels. Render tests cover all records, boundary counts and unsafe URLs. Browser history/focus interaction QA pending. |
| Mobile overflow | Added control-specific reflow: demo input/button stack below 560px, workspace header grows with wrapped actions, and preview/CTA text wraps. CSS source contracts and delivered production CSS checked; actual viewport measurements still pending. |
| Clickable logo | Already links home on both pages; verify rather than duplicate |
| Clickable phone | Needs a real approved contact number; do not invent one |
| Clickable email | Needs a real approved public contact address; do not invent one |
| All-page mobile optimisation | Form inputs now use 1rem text, key controls have 44px minimum targets, source labels remain visible while typing and URL instructions are associated programmatically. Reading text enlarged in cards. Final browser viewport/accessibility pass remains pending. |

## Repeat the link audit

From `frontend/`:

```sh
npm ci
npm run build
npm run test:links
```

The audit starts a temporary local production server, fetches the rendered pages,
and checks anchor destinations and fragment IDs. It also tests known broken fixtures
so the detector itself cannot silently pass. External websites are not crawled;
JavaScript-generated navigation must be covered separately by interaction testing.

## Verification limits

Use [Browser UI acceptance checks](browser-ui-qa.md) for the route/viewport matrix,
keyboard flows, safe failure checks and evidence format. All browser results in
that document are pending, not implied passes from code-level tests.

On 24 November the managed preview launcher passed Vite-only flags to Next.js and
failed to start. No mobile browser screenshots or viewport measurements are claimed.
On 2 December a fresh attempt failed identically (`next dev --host ... --strictPort`).
The launcher was stopped; working application scripts were not modified to compensate.
The production build and local HTTP link audit passed. GitHub Actions is the source
of truth for remote CI status; this checklist is not a deployment confirmation.

## Page-error recovery scope

`app/error.tsx` catches unexpected failures in child page rendering; it does not
replace request-level form errors, the custom 404, or cover failures in the root
layout itself. Retry calls Next.js's boundary reset only on an explicit click.
The recovery panel never receives the exception or performs a write request.
Its text warns users to check records after an uncertain save rather than blindly
resubmitting. Unit tests exercise rendering, privacy and the retry callback; they
do not demonstrate a real browser crash/recovery flow.

