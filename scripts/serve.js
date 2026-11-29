// Tiny static file server for the app in src/. Uses only Node's built-in
// modules (no dependencies). Used by `npm start` and by the browser tests.
//
//   node scripts/serve.js            -> http://localhost:8000
//   PORT=8123 node scripts/serve.js  -> http://localhost:8123

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..", "src");
const PORT = Number(process.env.PORT) || 8000;
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

const server = http.createServer(function (request, response) {
  let urlPath;
  try {
    urlPath = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  } catch (error) {
    response.writeHead(400).end("Bad request");
    return;
  }
  if (urlPath.endsWith("/")) {
    urlPath += "index.html";
  }
  const filePath = path.resolve(ROOT, "." + urlPath);
  // Never serve files outside src/.
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    response.writeHead(403).end("Forbidden");
    return;
  }
  fs.readFile(filePath, function (error, contents) {
    if (error) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
      return;
    }
    const type = TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream";
    response.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" }).end(contents);
  });
});

server.listen(PORT, function () {
  console.log("Club Task and Event Hub running at http://localhost:" + PORT);
  console.log("Press Ctrl+C to stop.");
});
