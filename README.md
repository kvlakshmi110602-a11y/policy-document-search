# Policy Document Search

An accessible, full-stack sample project by **Venkata Lakshmi Kothapalli** (Full Stack Developer) for finding insurance policy documents — with **fictional sample data only**. No real policies, customers, documents, or proprietary data.

![Architecture diagram](docs/architecture.svg)

## Features
- 24 fictional documents across 6 categories (Policy, Endorsement, Billing, Claims, Benefits, Compliance), 4 product lines, and 4 statuses (Current, Archived, Superseded, Draft)
- **Relevance-ranked keyword search**: every token must match (AND semantics); title hits weigh most, then tags/ID, then summary, then category/product/status — and each result shows its match score and which fields matched
- Filters for category, product, status, and updated-date range, plus a "bookmarked only" toggle
- **Facet counts** (e.g. "Claims (4) · Billing (2)") counted *before* the facet filters apply, so you can see what widening a filter would give
- Sorting by relevance, newest/oldest, title A–Z/Z–A, most pages, or largest file — via the sort menu or clickable table headers
- Server-side pagination (5/10/20 per page) with page clamping: asking for page 99 returns the last page instead of an error or an empty table
- Bookmark documents and open a document detail with sample version history
- Accessible UI (WCAG): every filter labelled, real table with caption and scoped headers, `aria-sort` on sorted columns, live-region result count and page position, status shown as text (never color-only), visible focus

## Tech stack
React.js, TypeScript, JavaScript (ES6+), HTML5, CSS3, Node.js (built-in `http` REST API), REST APIs, WCAG accessibility. Tests use Node's built-in test runner; the same logic is structured for Jest / React Testing Library in a larger app.

## Architecture / flowchart
```mermaid
flowchart LR
  A[Search UI<br/>React + TypeScript] -->|GET /api/documents?q=&filters| B{Validate query}
  B -->|bad values| C[422 field errors] --> A
  B -->|ok| D[Tokenize + score<br/>AND match · weighted fields]
  D --> E[Date range + bookmarks]
  E --> F[Facet counts<br/>before facet filters]
  F --> G[Category / product / status filters]
  G --> H[Sort] --> I[Paginate + clamp page]
  I --> J[Results table<br/>score · facets · pager]
```

## Run it (zero install)
```bash
node server/server.js
# open http://localhost:3009
```
The Node server serves a demo page (`public/index.html`) plus the API, so it runs with no dependencies. The React/TypeScript source for the same search lives in `src/` (`App.tsx`, `components/PolicyDocumentSearch.tsx`, `types.ts`).

Try it: search `beneficiary claim`, notice the match scores; filter to Claims and watch the facet counts still show other categories; set 5 per page and page through; bookmark a document and turn on "Bookmarked only".

## API
- `GET /api/meta` — categories, products, statuses, sorts, page sizes, document count
- `GET /api/documents?q=beneficiary+claim&category=Claims&sort=relevance&page=1&pageSize=10` — search → `200 { total, totalPages, page, facets, results }` or `422 { ok: false, errors }`
- `GET /api/documents/:id` — document detail with sample version history
- `POST /api/documents/:id/bookmark` — toggle a bookmark
- `GET /api/health` — `{ status: "ok", sampleDataOnly: true }`

## Tests
```bash
npm test   # node --test tests/search.test.js
```
12 tests cover the 24-document catalog and facet totals, AND token semantics, title-outranks-summary relevance, combined filters, facets counted before filtering, date ranges, title/pages/date sorting, pagination slicing and page clamping, per-field validation errors, bookmark toggle/filter, document detail history, and tokenization.

## What this demonstrates
A single shared search core (`lib/search.js`) used by the API and tests; a search pipeline ordered the way real document portals do it (match → rank → facet → filter → sort → paginate); explainable relevance (score + matched fields on every result); defensive pagination; and accessible data-table UX — the core patterns behind policy document libraries in insurance and finance.
