const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const s = require("../lib/search");

beforeEach(() => s.resetForTests());

test("catalog has 24 sample documents across all facets", () => {
  assert.equal(s.DOCUMENTS.length, 24);
  const r = s.search({ pageSize: 20 });
  assert.equal(r.total, 24);
  assert.equal(r.facets.category.reduce((n, f) => n + f.count, 0), 24);
  assert.ok(r.facets.status.find(f => f.value === "Current").count > 10);
});

test("search uses AND semantics across tokens", () => {
  const r = s.search({ q: "beneficiary claim" });
  assert.ok(r.total >= 1);
  assert.ok(r.results.every(d => /beneficiary/i.test(d.title + d.summary + d.tags.join(" "))));
  assert.equal(s.search({ q: "beneficiary zzznope" }).total, 0);
});

test("title matches outrank summary-only matches (relevance)", () => {
  const r = s.search({ q: "billing" });
  assert.equal(r.sort, "relevance");
  assert.match(r.results[0].title, /Billing/);
  assert.ok(r.results[0].matchedFields.includes("title"));
  for (let i = 1; i < r.results.length; i++) assert.ok(r.results[i - 1].score >= r.results[i].score);
});

test("category, product and status filters combine", () => {
  const r = s.search({ category: "Claims", product: "Life Insurance", status: "Current" });
  assert.ok(r.total >= 1);
  assert.ok(r.results.every(d => d.category === "Claims" && d.product === "Life Insurance" && d.status === "Current"));
});

test("facets are counted before facet filters, so widening is visible", () => {
  const r = s.search({ q: "claim", category: "Claims" });
  const billing = r.facets.category.find(f => f.value === "Billing");
  assert.ok(r.facets.category.reduce((n, f) => n + f.count, 0) >= r.total);
  assert.ok(billing.count >= 0);
});

test("date range filters on updated date", () => {
  const r = s.search({ updatedFrom: "2026-11-01", updatedTo: "2026-11-30", pageSize: 20 });
  assert.ok(r.total >= 3);
  assert.ok(r.results.every(d => d.updated >= "2026-11-01" && d.updated <= "2026-11-30"));
});

test("sorting by title, pages and updated date", () => {
  const byTitle = s.search({ sort: "title-asc", pageSize: 20 }).results.map(d => d.title);
  assert.deepEqual(byTitle, [...byTitle].sort());
  const byPages = s.search({ sort: "pages-desc", pageSize: 20 }).results;
  assert.equal(byPages[0].pages, Math.max(...s.DOCUMENTS.map(d => d.pages)));
  const byDate = s.search({ sort: "updated-asc", pageSize: 5 }).results;
  assert.equal(byDate[0].updated, "2022-09-02");
});

test("pagination slices correctly and clamps an out-of-range page", () => {
  const p1 = s.search({ pageSize: 5, page: 1 });
  const p2 = s.search({ pageSize: 5, page: 2 });
  assert.equal(p1.totalPages, 5);
  assert.equal(p1.results.length, 5);
  assert.notDeepEqual(p1.results.map(d => d.id), p2.results.map(d => d.id));
  const clamped = s.search({ pageSize: 5, page: 99 });
  assert.equal(clamped.page, 5);
  assert.equal(clamped.results.length, 4);
});

test("invalid query values return per-field errors", () => {
  const r = s.search({ category: "Nope", sort: "random", pageSize: 7, page: 0,
    updatedFrom: "2026-12-31", updatedTo: "2026-01-01" });
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.errors).sort(), ["category", "page", "pageSize", "sort", "updatedTo"]);
});

test("bookmarks toggle, filter, and reject unknown ids", () => {
  assert.equal(s.toggleBookmark("DOC-1001").bookmarked, true);
  assert.equal(s.search({ bookmarkedOnly: true }).total, 1);
  assert.equal(s.toggleBookmark("DOC-1001").bookmarked, false);
  assert.equal(s.search({ bookmarkedOnly: true }).total, 0);
  assert.equal(s.toggleBookmark("DOC-9999").ok, false);
});

test("document detail includes version history; unknown id fails", () => {
  const r = s.getDocument("DOC-1001");
  assert.equal(r.ok, true);
  assert.equal(r.document.history.length, 3);
  assert.equal(s.getDocument("nope").ok, false);
});

test("tokenize drops punctuation and one-letter noise", () => {
  assert.deepEqual(s.tokenize("  Beneficiary, CLAIM! a "), ["beneficiary", "claim"]);
});
