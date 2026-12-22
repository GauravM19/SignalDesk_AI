# Clear research context deliberately

The optional research-context disclosure now has **Clear research context**.
It first offers **Keep context** or **Confirm clear context**; keeping is the
initial focused choice. Copy any unsaved context text before confirming.

Confirmation clears only the current context and its quote-mode selection. It
does not delete a saved source/text record, erase the last answer/citations,
cancel a model call or submit another request. Existing answer quotes still refer
to the text submitted with that answer, not the now-empty editor. The action is
disabled during research and when the context is empty. Editing/loading context
or starting a new question resets any old confirmation.

This makes it easier to use another saved text/excerpt: clear the old context,
then choose **Use saved text in research** or **Use excerpt in research**. Neither
step invokes the model until you explicitly submit a question.

Control tests cover request/confirmation/cancellation, busy/empty states and
scope guidance. Static dashboard checks cover editor resets and preserved data;
the production build is checked. Real browser keyboard/focus acceptance remains
pending. This is not context-history storage, undo or autosave.
