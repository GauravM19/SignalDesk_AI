# Download a research answer

An explicit **Download answer (.txt)** action now sits beside Copy answer. It
uses the same validated formatter: the exact displayed answer, its evidence/demo
label, and only validated passage IDs/quotes plus the unverified-provenance notice.
It does not export hidden full context, invented URLs, provider metadata or keys.

The fixed filename is `signaldesk-research-answer.txt` and MIME type is UTF-8
plain text, not HTML. The browser creates a local Blob URL, dispatches one download
request, removes the temporary anchor and schedules URL revocation. Copy/download
share an in-flight guard. Validation/platform failures do not automatically retry.

The success notice says **requested**, not saved: browsers may open a preview or
require additional save/share interaction, especially on mobile. Platform failure
guidance asks the user to check downloads before retrying. This is not database
conversation persistence, an immutable audit log or proof of claim faithfulness.

Tests cover exact Unicode/text output, missing/invalid references, bounded content,
deferred completion, safe failures, one dispatch and cleanup. Browser/real-device
download acceptance is still required; mocked native-platform tests do not prove
that a file was saved on Android, iOS or any particular browser.
