// Policy Document Search — shared search core (fictional sample data only).
// One pure module used by the REST API, the demo UI logic and the tests, so
// ranking, filtering, faceting, sorting and pagination can never disagree.

const CATEGORIES = ["Policy", "Endorsement", "Billing", "Claims", "Benefits", "Compliance"];
const PRODUCTS = ["Life Insurance", "Annuity", "Retirement", "Group Benefits"];
const STATUSES = ["Current", "Archived", "Superseded", "Draft"];
const SORTS = ["relevance", "updated-desc", "updated-asc", "title-asc", "title-desc", "pages-desc", "size-desc"];
const PAGE_SIZES = [5, 10, 20];

// 24 fictional documents. Titles/summaries are generic insurance-document
// names invented for this demo — no real policy, customer or company data.
const RAW = [
  ["Term Life Policy Certificate", "Policy", "Life Insurance", "Current", "2026-11-18", 42, ["certificate", "term", "coverage"], "Certificate of coverage, term length, premium schedule and beneficiary rules."],
  ["Whole Life Policy Summary", "Policy", "Life Insurance", "Current", "2026-10-02", 28, ["whole life", "cash value"], "Summary of guaranteed cash value, dividends and loan provisions."],
  ["Beneficiary Change Endorsement", "Endorsement", "Life Insurance", "Current", "2026-09-14", 6, ["beneficiary", "change"], "Endorsement form and rules for updating primary and contingent beneficiaries."],
  ["Premium Billing Notice Guide", "Billing", "Life Insurance", "Current", "2026-08-21", 12, ["premium", "billing", "grace period"], "How premium notices, grace periods and lapse warnings work."],
  ["Life Claim Filing Checklist", "Claims", "Life Insurance", "Current", "2026-11-30", 9, ["claim", "checklist", "death benefit"], "Documents needed to file a death-benefit claim, step by step."],
  ["Accidental Death Rider Terms", "Endorsement", "Life Insurance", "Superseded", "2024-05-11", 14, ["rider", "accidental"], "Older rider wording replaced by the 2026 endorsement series."],
  ["Fixed Annuity Contract", "Policy", "Annuity", "Current", "2026-07-19", 56, ["fixed", "contract", "interest"], "Contract terms, credited interest, surrender charges and payout options."],
  ["Variable Annuity Prospectus Summary", "Policy", "Annuity", "Current", "2026-06-08", 88, ["variable", "prospectus", "fees"], "Plain-language summary of subaccounts, fees and living-benefit riders."],
  ["Annuity Withdrawal Request Guide", "Billing", "Annuity", "Current", "2026-11-05", 11, ["withdrawal", "surrender"], "Partial withdrawal rules, free-withdrawal amount and tax withholding."],
  ["Income Rider Endorsement", "Endorsement", "Annuity", "Draft", "2026-12-01", 17, ["income", "rider", "lifetime"], "Draft lifetime-income rider terms pending final review."],
  ["Annuity Beneficiary Claim Guide", "Claims", "Annuity", "Current", "2026-04-16", 10, ["claim", "beneficiary", "death benefit"], "How beneficiaries claim annuity death benefits and choose payout options."],
  ["401(k) Plan Highlights", "Benefits", "Retirement", "Current", "2026-11-12", 20, ["401k", "match", "enrollment"], "Eligibility, employer match, vesting and enrollment windows."],
  ["Retirement Plan Loan Policy", "Policy", "Retirement", "Current", "2026-03-27", 15, ["loan", "repayment"], "Loan limits, repayment schedule and what happens at separation."],
  ["Rollover and Distribution Guide", "Benefits", "Retirement", "Current", "2026-09-30", 24, ["rollover", "distribution", "ira"], "Rollover options, required minimum distributions and withholding."],
  ["Pension Benefit Statement Notes", "Benefits", "Retirement", "Archived", "2023-12-15", 8, ["pension", "statement"], "Archived notes explaining older pension benefit statements."],
  ["Group Life Enrollment Booklet", "Benefits", "Group Benefits", "Current", "2026-10-20", 34, ["group", "enrollment", "open enrollment"], "Group life options, evidence of insurability and open-enrollment dates."],
  ["Disability Coverage Summary", "Policy", "Group Benefits", "Current", "2026-08-09", 22, ["disability", "income protection"], "Short- and long-term disability benefit amounts and waiting periods."],
  ["Group Billing Reconciliation Guide", "Billing", "Group Benefits", "Current", "2026-11-22", 18, ["billing", "reconciliation", "employer"], "How employer group bills are reconciled against enrollment changes."],
  ["Wellness Program Compliance Notice", "Compliance", "Group Benefits", "Current", "2026-05-13", 7, ["wellness", "compliance", "notice"], "Required notices and privacy rules for workplace wellness programs."],
  ["Privacy and Data Use Notice", "Compliance", "Life Insurance", "Current", "2026-01-26", 13, ["privacy", "data", "notice"], "What sample customer data is collected, shared and retained."],
  ["Anti-Money-Laundering Procedure", "Compliance", "Annuity", "Archived", "2022-09-02", 19, ["aml", "compliance", "procedure"], "Archived AML procedure replaced by the current compliance manual."],
  ["Claims Appeal Rights Notice", "Claims", "Group Benefits", "Current", "2026-10-31", 9, ["appeal", "claim", "rights"], "How to appeal a denied group claim and the review timelines."],
  ["Premium Waiver Endorsement", "Endorsement", "Life Insurance", "Current", "2026-02-17", 8, ["waiver", "premium", "disability"], "Waiver-of-premium terms when the insured becomes disabled."],
  ["Retirement Income Estimate Methodology", "Compliance", "Retirement", "Draft", "2026-12-10", 26, ["methodology", "estimate", "income"], "Draft methodology behind retirement income estimates and assumptions."],
];

const DOCUMENTS = RAW.map((r, i) => ({
  id: `DOC-${1001 + i}`,
  title: r[0], category: r[1], product: r[2], status: r[3],
  updated: r[4], pages: r[5], sizeKb: r[5] * 37 + 120,
  tags: r[6], summary: r[7],
  ownerTeam: `${r[1]} Documentation (sample)`,
  version: r[3] === "Draft" ? "0.9-draft" : r[3] === "Archived" ? "1.0" : "3.2",
}));

let bookmarks = new Set();

function tokenize(q) {
  return String(q || "").toLowerCase().split(/[^a-z0-9]+/).filter(t => t.length >= 2);
}

// Relevance: title hits weigh most, then tags/id, then summary/category/product.
// Every token must match somewhere (AND semantics), like a real doc portal.
function scoreDocument(doc, tokens) {
  if (!tokens.length) return { score: 0, matchedFields: [] };
  const fields = {
    title: doc.title.toLowerCase(),
    tags: doc.tags.join(" ").toLowerCase(),
    id: doc.id.toLowerCase(),
    summary: doc.summary.toLowerCase(),
    meta: `${doc.category} ${doc.product} ${doc.status}`.toLowerCase(),
  };
  const weights = { title: 10, tags: 6, id: 6, summary: 3, meta: 2 };
  let score = 0; const matched = new Set();
  for (const token of tokens) {
    let hit = false;
    for (const [field, text] of Object.entries(fields)) {
      if (text.includes(token)) { score += weights[field]; matched.add(field); hit = true; }
    }
    if (!hit) return null; // AND: one unmatched token excludes the document
  }
  return { score, matchedFields: [...matched] };
}

function isIsoDate(s) {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    !Number.isNaN(new Date(s + "T12:00:00Z").getTime()) &&
    new Date(s + "T12:00:00Z").toISOString().slice(0, 10) === s;
}

function validateQuery(input = {}) {
  const errors = {};
  if (input.category && !CATEGORIES.includes(input.category)) errors.category = `Choose one of: ${CATEGORIES.join(", ")}.`;
  if (input.product && !PRODUCTS.includes(input.product)) errors.product = `Choose one of: ${PRODUCTS.join(", ")}.`;
  if (input.status && !STATUSES.includes(input.status)) errors.status = `Choose one of: ${STATUSES.join(", ")}.`;
  if (input.sort && !SORTS.includes(input.sort)) errors.sort = `Choose one of: ${SORTS.join(", ")}.`;
  if (input.pageSize !== undefined && !PAGE_SIZES.includes(Number(input.pageSize)))
    errors.pageSize = `Page size must be one of: ${PAGE_SIZES.join(", ")}.`;
  if (input.page !== undefined && (!Number.isInteger(Number(input.page)) || Number(input.page) < 1))
    errors.page = "Page must be a whole number of 1 or more.";
  if (input.updatedFrom && !isIsoDate(input.updatedFrom)) errors.updatedFrom = "Use a date like 2026-01-01.";
  if (input.updatedTo && !isIsoDate(input.updatedTo)) errors.updatedTo = "Use a date like 2026-12-31.";
  if (!errors.updatedFrom && !errors.updatedTo && input.updatedFrom && input.updatedTo && input.updatedFrom > input.updatedTo)
    errors.updatedTo = "End date must be on or after the start date.";
  if (input.q && String(input.q).length > 120) errors.q = "Search text must be 120 characters or fewer.";
  return errors;
}

function facetCounts(docs, key, values) {
  return values.map(value => ({ value, count: docs.filter(d => d[key] === value).length }));
}

// Search pipeline: token match + score → date range → facets (counted before
// category/product/status filters, so users see what widening would give) →
// facet filters → sort → paginate with page clamping.
function search(input = {}) {
  const errors = validateQuery(input);
  if (Object.keys(errors).length) return { ok: false, errors };
  const tokens = tokenize(input.q);
  const sort = input.sort || (tokens.length ? "relevance" : "updated-desc");
  const pageSize = Number(input.pageSize) || 10;

  let scored = [];
  for (const doc of DOCUMENTS) {
    const s = scoreDocument(doc, tokens);
    if (s) scored.push({ ...doc, score: s.score, matchedFields: s.matchedFields, bookmarked: bookmarks.has(doc.id) });
  }
  if (input.updatedFrom) scored = scored.filter(d => d.updated >= input.updatedFrom);
  if (input.updatedTo) scored = scored.filter(d => d.updated <= input.updatedTo);
  if (input.bookmarkedOnly) scored = scored.filter(d => d.bookmarked);

  const facets = {
    category: facetCounts(scored, "category", CATEGORIES),
    product: facetCounts(scored, "product", PRODUCTS),
    status: facetCounts(scored, "status", STATUSES),
  };

  let filtered = scored;
  if (input.category) filtered = filtered.filter(d => d.category === input.category);
  if (input.product) filtered = filtered.filter(d => d.product === input.product);
  if (input.status) filtered = filtered.filter(d => d.status === input.status);

  const by = {
    "relevance": (a, b) => b.score - a.score || b.updated.localeCompare(a.updated) || a.title.localeCompare(b.title),
    "updated-desc": (a, b) => b.updated.localeCompare(a.updated) || a.title.localeCompare(b.title),
    "updated-asc": (a, b) => a.updated.localeCompare(b.updated) || a.title.localeCompare(b.title),
    "title-asc": (a, b) => a.title.localeCompare(b.title),
    "title-desc": (a, b) => b.title.localeCompare(a.title),
    "pages-desc": (a, b) => b.pages - a.pages || a.title.localeCompare(b.title),
    "size-desc": (a, b) => b.sizeKb - a.sizeKb || a.title.localeCompare(b.title),
  };
  filtered = [...filtered].sort(by[sort]);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Number(input.page) || 1, totalPages); // clamp, never error on stale page
  const results = filtered.slice((page - 1) * pageSize, page * pageSize);
  return { ok: true, q: input.q || "", tokens, sort, page, pageSize, total, totalPages, facets, results, sampleDataOnly: true };
}

function getDocument(id) {
  const doc = DOCUMENTS.find(d => d.id === id);
  if (!doc) return { ok: false, errors: { id: "Document not found." } };
  return { ok: true, document: { ...doc, bookmarked: bookmarks.has(doc.id),
    history: [
      { version: doc.version, date: doc.updated, note: "Current sample version." },
      { version: "2.0", date: "2025-06-15", note: "Sample revision: clearer headings and accessibility pass." },
      { version: "1.0", date: "2024-01-10", note: "Initial sample publication." },
    ] } };
}

function toggleBookmark(id) {
  if (!DOCUMENTS.some(d => d.id === id)) return { ok: false, errors: { id: "Document not found." } };
  bookmarks.has(id) ? bookmarks.delete(id) : bookmarks.add(id);
  return { ok: true, id, bookmarked: bookmarks.has(id), bookmarkCount: bookmarks.size };
}

function resetForTests() { bookmarks = new Set(); }

module.exports = { CATEGORIES, PRODUCTS, STATUSES, SORTS, PAGE_SIZES, DOCUMENTS,
  tokenize, scoreDocument, validateQuery, search, getDocument, toggleBookmark, resetForTests };
