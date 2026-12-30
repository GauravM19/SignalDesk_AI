# Dedicated source library

Open `/sources` from the dashboard or any dedicated workspace page. This real
route has its own title, description and active navigation item. It reuses the
existing metadata create, local search, rename and acknowledged removal flows.
It does not replace or apply the separate, unmerged redesign archive.

- Writes remain disabled until a validated workspace snapshot loads. A failed
  refresh preserves last-loaded records and labels them as potentially stale.
- One synchronous write guard prevents overlapping creates, renames and removals.
  Removal also requires explicit confirmation and the saved-text deletion checkbox.
- Unconfirmed writes block further writes until a complete refresh succeeds.
  Forms retain unsent entries; rename conflicts preserve the rename draft.
- No background retries or new LLM requests occur. Unsaved-edit navigation warnings
  are best effort, not autosave, persisted forms or mobile crash recovery.
- Source text tools remain on `/dashboard#sources`, linked explicitly rather than
  pretending metadata registration fetches or indexes feed contents.
  Each valid row also links to its own `/sources/{uuid}` page for editing manually
  supplied text; see [source details](source-details.md).

The page now reads only the source list, independently from briefings. The
streamed list limit and read deadline still apply. This is not server-side
pagination, authenticated ownership or RSS
ingestion. Native links leave page-local state behind. Keep the prototype private.

Verification includes production HTTP route/title/metadata/navigation/link checks,
initial disabled-form and unavailable-count assertions, source integration guards,
and the existing request/search/removal/rename contract tests. A production build
and these checks are not interactive browser, keyboard or viewport acceptance.
