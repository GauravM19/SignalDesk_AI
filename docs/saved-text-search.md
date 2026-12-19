# Search manually saved source text

The dashboard's **Find saved text** panel searches literal phrases in database
text you supplied through the saved-text editor. It does not fetch URLs, search
source titles, crawl RSS, use embeddings or ask an LLM. The open ingestion and
source-linked citation issues are not complete because of this feature.

## Workflow

1. Save source metadata, then create its text through **Saved source text**.
2. In **Find saved text**, submit a phrase of 2–100 characters.
3. Review up to 10 matching records, ordered by saved-text update time, newest
   first, with source ID breaking ties. These are not the top 10 by relevance.
4. **Use excerpt in research** explicitly copies only that excerpt into context
   and enables exact quoted excerpts. It will not overwrite different research
   context or submit an AI request. Review the text before asking a question.

No matches is a genuine empty snapshot, not demo data. A `hasMore` flag means more
records matched; refine the phrase. It is not a total count. Results can become
stale after a write; search again for a new snapshot. A stored source name
identifies the user's record, not externally verified provenance.

## API and bounds

`POST /api/sources/text-search`, JSON `{ "query": "support responds" }`, returns
`query`, `mode: "SAVED_TEXT_PHRASE"`, `hasMore`, and `matches`. Each match has
`sourceId`, `name`, `excerpt`, `version`, `updatedAt`, and `origin: "USER_SUPPLIED"`.
No full document, source URL, model score or grounding claim is returned.
POST keeps the phrase out of the request URL; responses are `no-store`.

The database applies a parameterised, case-insensitive literal substring filter.
SQL LIKE `%`, `_` and the `!` escape marker are escaped. It selects at most 11
rows to detect an extra match; the API returns at most 10 excerpts of at most 400
UTF-16 code units, cut without splitting surrogate pairs. A three-second JPA
query-timeout hint depends on driver support; it is not an end-to-end guarantee.
The browser uses a 10-second request/body deadline, cancellation and late-result
guards. There are no automatic retries or calls to the AI service.

Case matching follows database collation, not language-aware tokenisation. There
is no full-text index: substring filtering may scan stored text and is intended
only for this small local prototype, not production RAG or scale claims.

## Verification and release limits

H2 HTTP tests cover saved-content matches, metadata exclusion, literal wildcards,
injection strings, validation, bounds/order, deletion and Unicode excerpts.
Frontend tests cover contract validation, safe projection, empty results, failure,
cancellation and static integration. They do not establish real PostgreSQL query
behaviour, browser accessibility or live model quality.

Authentication and workspace isolation remain absent. Keep loopback bindings and
use non-sensitive demo text. Do not expose a shared search endpoint until
ownership, database integration, indexing and public-access controls exist.
Search itself uses no AI tokens; subsequent explicit research submissions use
the configured provider and its allowance.
