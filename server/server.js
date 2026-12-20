// Zero-dependency Node.js REST API + static demo server.
const http = require("http"); const fs = require("fs"); const path = require("path");
const s = require("../lib/search");
const PORT = process.env.PORT || 3009;
const sendJson = (res, status, body) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/" && req.method === "GET") { res.writeHead(200, { "Content-Type": "text/html" }); return res.end(fs.readFileSync(path.join(__dirname, "..", "public", "index.html"))); }
  if (url.pathname === "/api/health") return sendJson(res, 200, { status: "ok", sampleDataOnly: true });
  if (url.pathname === "/api/meta" && req.method === "GET") return sendJson(res, 200, {
    categories: s.CATEGORIES, products: s.PRODUCTS, statuses: s.STATUSES,
    sorts: s.SORTS, pageSizes: s.PAGE_SIZES, totalDocuments: s.DOCUMENTS.length, sampleDataOnly: true });
  if (url.pathname === "/api/documents" && req.method === "GET") {
    const p = Object.fromEntries(url.searchParams);
    if (p.bookmarkedOnly !== undefined) p.bookmarkedOnly = p.bookmarkedOnly === "true";
    const r = s.search(p);
    return sendJson(res, r.ok ? 200 : 422, r);
  }
  const detail = url.pathname.match(/^\/api\/documents\/([^/]+)$/);
  if (detail && req.method === "GET") { const r = s.getDocument(decodeURIComponent(detail[1])); return sendJson(res, r.ok ? 200 : 404, r); }
  const bookmark = url.pathname.match(/^\/api\/documents\/([^/]+)\/bookmark$/);
  if (bookmark && req.method === "POST") { const r = s.toggleBookmark(decodeURIComponent(bookmark[1])); return sendJson(res, r.ok ? 200 : 404, r); }
  sendJson(res, 404, { error: "Not found." });
});
if (require.main === module) server.listen(PORT, () => console.log(`Policy Document Search at http://localhost:${PORT}`));
module.exports = server;
