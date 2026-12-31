# Which request produced this answer?

Research results on the landing demo, dashboard and dedicated `/research` page
now display **Answered question**, the trimmed context length and whether exact
quotes were requested. These details come from the request accepted by the local
single-flight session, not fields returned by the provider or the current form.
Editing a question or clearing context does not relabel an existing answer.

The record is published only with the corresponding successful answer. A new run,
error or cancellation clears it along with the previous answer. Duplicate submits
and late cancelled/disposed results cannot replace a newer request's identity.
The question is trimmed exactly like the wire request; lengths use JavaScript
UTF-16 string units, matching existing input limits rather than grapheme counts.

Only the bounded question, context length and boolean quote option are retained.
There is no additional full-context copy, source ID, URL, key, saved conversation,
server record or browser storage. Existing answer copy/download output is unchanged
and does not include this on-screen request record. Copy the question separately
if needed. Continue using only non-sensitive questions and context.

This is a local association between input and output, not proof that context was
used correctly, semantic grounding, verified citations or an app-specific scope
policy. Two different contexts can have the same length; the UI does not claim to
detect context edits or reconstruct cleared text. Quote requests are not successful
quote verification. Existing evidence labels and validated excerpts remain separate.

Tests cover normalization/bounds, known-field projection, no retained context,
duplicate submissions, provider metadata rejection, cancellation, obsolete replies,
local input edits, escaping and all three page integrations. Production build and
route tests do not substitute for interactive browser or mobile acceptance.
