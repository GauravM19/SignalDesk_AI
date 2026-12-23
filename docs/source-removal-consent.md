# Confirm the full effect of source removal

Removing a source already deletes its saved text in the same backend transaction.
The previous UI warning mentioned metadata but did not clearly name that text.
The confirmation now explains both effects and suggests renaming if only a label
needs correction. A labelled checkbox acknowledges that saved text is removed too.

**Confirm removal** stays disabled until acknowledgement. The callback and the
dashboard's DELETE handler both check acknowledgement; it resets when another
source is selected, the confirmation is cancelled or the attempt finishes.
**Keep source** is available before acknowledgement and retains initial focus.
Checkbox/label focus and touch-target rules are included; live browser acceptance
remains pending.

Success messages distinguish actual deletion from an already absent source and
explain that briefing drafts remain. There is no undo, archive or fabricated
saved-text-presence check. Acknowledgement is required for every source because
its text may have changed in another client; the UI does not fetch private text
just to display this warning. Copy any unsaved local draft before removal.

This is a user-interface consent guard, not authentication, access control or a
new API permission. The DELETE contract is unchanged; direct API clients remain
responsible for their actions. Tests cover unchecked/checked/busy callbacks,
cancellation, reset wiring and accessible label/focus rules. Existing Java tests
cover the actual transactional source/text deletion; PostgreSQL verification is
still a separate, unfinished acceptance gate.
