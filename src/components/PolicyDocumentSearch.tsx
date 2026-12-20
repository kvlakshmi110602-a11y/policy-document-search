import { useCallback, useEffect, useState } from "react";
import type { PolicyDocument, SearchResponse } from "../types";

// Accessible document search: every filter is labelled, results are a real
// table with caption + scoped headers + aria-sort, the result count and page
// position are announced in live regions, and status is text (never
// color-only). The server owns ranking/filtering/pagination; the UI only
// sends query state and renders what comes back.
export function PolicyDocumentSearch() {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [product, setProduct] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [meta, setMeta] = useState<{ categories: string[]; products: string[]; statuses: string[] }>(
    { categories: [], products: [], statuses: [] });
  const [data, setData] = useState<SearchResponse | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => { fetch("/api/meta").then(r => r.json()).then(setMeta); }, []);

  const run = useCallback(async () => {
    const p = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (q) p.set("q", q);
    if (category) p.set("category", category);
    if (product) p.set("product", product);
    if (status) p.set("status", status);
    if (sort) p.set("sort", sort);
    if (bookmarkedOnly) p.set("bookmarkedOnly", "true");
    const r: SearchResponse = await (await fetch(`/api/documents?${p}`)).json();
    if (!r.ok) { setErrors(r.errors ?? {}); return; }
    setErrors({}); setData(r); if (r.page !== page) setPage(r.page);
  }, [q, category, product, status, sort, page, pageSize, bookmarkedOnly]);

  useEffect(() => { run(); }, [run]);

  async function toggleBookmark(doc: PolicyDocument) {
    await fetch(`/api/documents/${doc.id}/bookmark`, { method: "POST" });
    run();
  }
  const resetPage = <T,>(setter: (v: T) => void) => (v: T) => { setter(v); setPage(1); };

  return (
    <main>
      <h1>Policy Document Search</h1>
      <p>Fictional sample documents only — no real policies or customers.</p>
      {Object.keys(errors).length > 0 && (
        <div role="alert"><strong>Please fix:</strong>
          <ul>{Object.values(errors).map(e => <li key={e}>{e}</li>)}</ul></div>
      )}
      <label htmlFor="q">Keyword search</label>
      <input id="q" type="search" value={q} placeholder="e.g. beneficiary claim"
        onChange={e => resetPage(setQ)(e.target.value)} />
      <label htmlFor="category">Category</label>
      <select id="category" value={category} onChange={e => resetPage(setCategory)(e.target.value)}>
        <option value="">All categories</option>
        {meta.categories.map(c => <option key={c}>{c}</option>)}
      </select>
      <label htmlFor="product">Product</label>
      <select id="product" value={product} onChange={e => resetPage(setProduct)(e.target.value)}>
        <option value="">All products</option>
        {meta.products.map(p => <option key={p}>{p}</option>)}
      </select>
      <label htmlFor="status">Status</label>
      <select id="status" value={status} onChange={e => resetPage(setStatus)(e.target.value)}>
        <option value="">All statuses</option>
        {meta.statuses.map(s => <option key={s}>{s}</option>)}
      </select>
      <label htmlFor="sort">Sort by</label>
      <select id="sort" value={sort} onChange={e => resetPage(setSort)(e.target.value)}>
        <option value="">Best match / newest</option>
        <option value="relevance">Relevance</option>
        <option value="updated-desc">Newest first</option>
        <option value="updated-asc">Oldest first</option>
        <option value="title-asc">Title A–Z</option>
        <option value="title-desc">Title Z–A</option>
        <option value="pages-desc">Most pages</option>
        <option value="size-desc">Largest file</option>
      </select>
      <label htmlFor="pageSize">Results per page</label>
      <select id="pageSize" value={pageSize} onChange={e => resetPage(setPageSize)(Number(e.target.value))}>
        {[5, 10, 20].map(n => <option key={n} value={n}>{n}</option>)}
      </select>
      <button aria-pressed={bookmarkedOnly}
        onClick={() => { setBookmarkedOnly(v => !v); setPage(1); }}>Bookmarked only</button>

      <p aria-live="polite">{data ? `${data.total} documents found · sorted by ${data.sort}.` : "Loading…"}</p>
      {data && <p>Categories in these results: {data.facets.category.filter(f => f.count)
        .map(f => `${f.value} (${f.count})`).join(" · ")}</p>}

      <table>
        <caption>Policy documents</caption>
        <thead><tr>
          <th scope="col" aria-sort={data?.sort === "title-asc" ? "ascending" : "none"}>
            <button onClick={() => resetPage(setSort)("title-asc")}>Title</button></th>
          <th scope="col">Category</th><th scope="col">Product</th><th scope="col">Status</th>
          <th scope="col" aria-sort={data?.sort === "updated-desc" ? "descending" : "none"}>
            <button onClick={() => resetPage(setSort)("updated-desc")}>Updated</button></th>
          <th scope="col" aria-sort={data?.sort === "pages-desc" ? "descending" : "none"}>
            <button onClick={() => resetPage(setSort)("pages-desc")}>Pages</button></th>
          <th scope="col">Bookmark</th>
        </tr></thead>
        <tbody>
          {data?.results.map(d => (
            <tr key={d.id}>
              <td><strong>{d.title}</strong><br />{d.id} · v{d.version} · {d.sizeKb} KB<br />
                {d.summary}<br />Tags: {d.tags.join(", ")}
                {d.score > 0 && <> · match score {d.score} ({d.matchedFields.join(", ")})</>}</td>
              <td>{d.category}</td><td>{d.product}</td><td>{d.status}</td>
              <td>{d.updated}</td><td>{d.pages}</td>
              <td><button aria-pressed={d.bookmarked} aria-label={`Bookmark ${d.title}`}
                onClick={() => toggleBookmark(d)}>{d.bookmarked ? "Bookmarked" : "Bookmark"}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {data?.total === 0 && <p>No documents match — try fewer keywords or clear a filter.</p>}

      <nav aria-label="Search results pages">
        <button disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</button>
        <span aria-live="polite">Page {data?.page ?? 1} of {data?.totalPages ?? 1}</span>
        <button disabled={!data || page >= data.totalPages} onClick={() => setPage(p => p + 1)}>Next</button>
      </nav>
    </main>
  );
}
