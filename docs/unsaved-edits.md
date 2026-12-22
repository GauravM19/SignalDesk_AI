# Unsaved edits and navigation

Source-text edits, rename drafts and nonempty source/briefing creation forms now
request the browser's native warning before a full-page navigation, reload or tab
close. The saved-text panel also shows a visible unsaved-edits notice. Clean forms
do not register a warning. A pending explicit saved-text clear also requests one:
the deletion may already have committed if the page leaves.

This does not autosave, persist drafts in local/session storage, alter the model
request, or send draft text anywhere. The warning uses the browser's generic
message, not the private text. Save or copy important work before leaving.

## Limits

`beforeunload` is best-effort and commonly requires prior user interaction. It may
not fire when a mobile browser/app is killed. It is not a router-level blocker or
a guarantee against crashes, background termination or data loss. Same-page
anchors, sidebar links and source switching keep their existing behaviour; dirty
source switching still requires an explicit discard. A time-only change in an
otherwise empty briefing form and unsent research questions/context are outside
this guard. Leaving during a request does not undo it or guarantee zero AI usage.

The listener is attached only while its form is dirty and removed on clean-state
changes/unmount. Each form owns its listener, so one cleanup cannot remove another
form's protection. Tests cover listener dispatch/cleanup, no draft disclosure and
static hook integration. The frontend production build is checked too; live
browser/mobile warning behaviour remains a separate acceptance check.
