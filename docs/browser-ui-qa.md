# Browser UI acceptance checks

Status: **not executed**. Passing unit, render and CSS-contract tests does not
establish that a page fits a viewport or that keyboard focus behaves correctly.
Use this checklist to record actual browser evidence, not to infer a pass.

## Prepare safely

1. Record `git rev-parse HEAD`, browser/version, OS, viewport and zoom.
2. Start Docker Desktop, then run `docker compose up -d --build` from the repository
   root. Inspect `docker compose ps` and service logs if a service is unavailable.
3. Use `http://localhost:3000`. Do not test against production data. Leave the
   model key empty for the no-cost demo checks; never include credentials in evidence.
4. Source-save checks create persistent records. Use a disposable local test
   database and record what you created. Do not delete a volume to clean up tests.

## Viewport matrix

Run each route at every size, including with the mobile menu open where available.
Record browser evidence separately for each combination.

| Route | Viewports (CSS pixels) | Additional condition | Result |
| --- | --- | --- | --- |
| `/` | 320×740, 390×844, 768×1024, 1440×900 | Menu open/closed; 844×390 landscape | Pending |
| `/dashboard` | 320×740, 390×844, 768×1024, 1440×900 | Empty lists, loaded lists, long source names, six or more sources | Pending |
| `/missing-page` | 320×740, 390×844, 768×1024, 1440×900 | Both recovery links reachable | Pending |
| `/` and `/dashboard` | Desktop at 200% browser zoom | No lost labels, controls or information | Pending |

Expected: no document-wide horizontal scrolling, clipped text, overlapping header
actions or unreachable controls. At narrow widths the demo form stacks and the
workspace header grows; source labels remain visible while typing.

For a read-only measurement in your own page's DevTools console:

```js
({
  viewport: document.documentElement.clientWidth,
  content: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
  zoom: window.devicePixelRatio
})
```

`content` should not exceed `viewport` by more than 1 CSS pixel. Device-pixel ratio
is diagnostic only, not a reliable browser-zoom reading. Inspect screenshots and
scroll the page too: clipped content can pass a width measurement. The menu's
own vertical scroll area is intentional, not a document-overflow failure.

## Keyboard and navigation

- Reload the landing page. First Tab reveals Skip to main content; Enter reaches
  the content target without stepping through the repeated navigation.
- On mobile, open Menu with keyboard. Escape closes it and returns focus to its
  summary. Selecting a link must not leave focus in hidden menu content.
- Clicking an outside control or tabbing outside closes the menu without stealing
  focus from that control. In landscape, every menu link remains reachable.
- Open `/dashboard#sources`, then use Briefings and Research chat. Verify the
  selected link and `aria-current="location"` match the hash. Use browser Back and
  Forward and check again. Manual scrolling alone does not change the URL selection.
- Open the additional-sources disclosure with Enter/Space; every record and its
  feed link should be reachable. Feed links announce a new tab.
- Logos and Home links lead home; footer links reach their named destinations.
  The missing-page screen remains a 404 in the Network panel, not a successful page.
- Check reduced-motion preference: anchor navigation should not animate smoothly.

## Forms and failure states

| Check | Expected result |
| --- | --- |
| Save a valid test RSS source | Saving state; one POST; success names the saved source; fields clear; metadata-only limitation stated |
| Blank name or invalid URL | No successful save; understandable validation; entered values retained |
| Search loaded source metadata, then clear | Name/type/URL terms filter the displayed rows without changing the saved-source count; clearing restores the list |
| Select Remove source, then Keep source | No DELETE request; record retained; focus returns to its remove control |
| Confirm removal of a disposable test source | One DELETE; controls disabled while pending; successful 204 removes the record and updates count |
| Removal API returns 404 | Record reconciled as already absent; no automatic second request |
| Removal network/API failure | Record retained; separate error alert; refresh before retrying an uncertain removal |
| Java API unavailable during refresh | Error alert; previously loaded records retained and labelled stale; no invented counts |
| API returns empty lists | Zero counts, not demo fallbacks |
| Research question below 3 or above 500 characters | Validation prevents a request; no false answer |
| Submit research twice rapidly | One in-flight request; pending state and disabled submit |
| AI service unavailable or returns an error | Alert separate from answer; safe retry guidance; no raw upstream details |
| Demo response, no model key | Explicit demo/not-evidence-backed label |
| Paste optional dashboard context | Character count and 12,000 limit; context goes to the AI service only on research submission; no automatic retrieval claim |
| Copy a research answer | Clipboard includes status label and answer; success appears only after the write succeeds |
| Deny clipboard permission | Manual-copy guidance, no false success, original answer remains selectable |
| Uncertain source save | Refresh and inspect records before resubmitting; do not assume failure means no write |

Use the browser's request-blocking controls for service-unavailable checks and
remove those rules afterwards. Only an isolated test instance should be used for
server-error or unexpected-render-failure injection. Do not add a crash endpoint
or a production query parameter to trigger failures. Page-error tests currently
cover the panel and retry callback, not real crash-and-recovery browser behaviour.

## Evidence record

For each check, record: commit SHA; route; browser/version; viewport/zoom; setup;
steps; expected/actual result; pass/fail; screenshot or log reference. Redact all
credentials and personal data. File a concrete failure before changing CSS.

Do not mark the overall mobile/accessibility pass complete until the matrix and
keyboard/form checks have recorded results. This is a practical regression pass,
not a formal accessibility certification.

## Source removal implementation (7 December 2026)

The dashboard uses the existing Java DELETE endpoint only after a separate
confirmation. Cancel is initially focused; save/refresh/other removal controls
are disabled during conflicting operations. After an attempted removal, focus
returns to the source-library heading. The record is removed locally only for
204 (removed) or 404 (already absent). Network failures and other responses retain
it and ask for a refresh; there is no automatic retry or optimistic deletion.

Request tests use injected responses, not a live database. Render/callback tests
cover confirmation and cancellation, not real browser focus. The source-removal
part of issue #3 is implemented; real syncing and ingest status remain unimplemented.

## Briefing draft creation — browser checks pending

- Wait for the workspace to load; confirm the draft form is disabled beforehand.
- Submit a title, topic and HH:mm requested time. Confirm the draft appears once,
  the title/topic fields clear only after success, and the message does not claim
  generation, scheduling or delivery.
- While saving, verify refresh/source-write controls are disabled. Double-submit
  and confirm only one POST is sent.
- Simulate a failed/uncertain POST. Confirm inputs remain and refresh is recommended
  before retrying. Do not automatically resubmit an uncertain write.
- Refresh and, on a disposable local database, restart Java. Check that the saved
  draft keeps the same identifier and creation time.
- Check labels, keyboard submission, error/success announcements and all fields
  at the viewport sizes above. Automated request/render tests do not replace this
  browser interaction and focus verification.

