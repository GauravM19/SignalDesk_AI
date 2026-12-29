# Exporting loaded source metadata

On `/sources`, successfully refresh records and choose **Export all loaded sources
(.csv)**. The export contains the complete loaded source list, even if the local
name/URL search currently hides some rows. It makes no API or LLM request.

Only `id`, `name`, `type`, `url` and `metadata_status` are included. Hidden fields,
saved text, briefing drafts, questions, answers and configuration are excluded.
`READY` is the stored metadata status, not proof that feed content was fetched,
indexed or verified. This snapshot is not a full database backup or a total-count
guarantee; server-side pagination remains unfinished.

CSV uses quoted fields, doubled embedded quotes, CRLF record separators and a
UTF-8 BOM for common spreadsheet applications. Formula-like values and leading
tab/line-break cells receive an apostrophe prefix before quoting. This changes
those exported cells deliberately; quoting alone does not neutralise formulas.
Review imported data and do not enable spreadsheet macros or remove protections
from untrusted values. Other applications may interpret CSV differently.

Exports reject malformed/duplicate records, more than 5,000 records or more than
2 MiB of encoded output. No truncated/partial file is offered. A confirmed empty
snapshot exports headers only. The button is disabled during initial/refresh
loading, writes, removal confirmation, unconfirmed-write recovery or failed reads.

Download feedback reports a browser **request**, not a guaranteed saved file.
Mobile browsers may preview or share it. Check downloads before retrying a failed
request. The normal browser object-URL cleanup is reused from research downloads.
No export history or new browser storage is created; handle downloaded metadata
as local data and delete it when no longer needed.

Tests cover exact CSV structure, delimiters/Unicode, formula neutralisation,
metadata projection, invalid/large snapshots, one awaited dispatch and guarded
UI wiring. Production route/build tests remain separate from interactive browser
file-save, spreadsheet-import and device acceptance, which have not been run.
