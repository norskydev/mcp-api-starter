// Remote use: Streamable HTTP, stateless (a fresh server per request, so nothing leaks between users).
// Each request must carry the user's own API credential as a Bearer token, and every API call runs with it.
// For a public server, put an OAuth 2.1 authorization server in front (the MCP auth spec) instead of raw tokens.
import express from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createServer } from "./server.js";

const app = express();
app.use(express.json({ limit: "1mb" }));

// Tiny per-token rate limit (60 requests a minute). Use your gateway's limiter in production.
const hits = new Map<string, { n: number; t: number }>();
function limited(token: string) {
  const now = Date.now();
  const h = hits.get(token);
  if (!h || now - h.t > 60_000) { hits.set(token, { n: 1, t: now }); return false; }
  return ++h.n > 60;
}

app.post("/mcp", async (req, res) => {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).set("WWW-Authenticate", "Bearer").json({ error: "missing bearer token" });
  if (limited(token)) return res.status(429).json({ error: "rate limited" });

  const server = createServer(token);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on("close", () => { transport.close(); server.close(); });
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});

// Stateless mode: no server-to-client stream or session to delete.
app.get("/mcp", (_req, res) => res.status(405).set("Allow", "POST").end());
app.delete("/mcp", (_req, res) => res.status(405).set("Allow", "POST").end());

const port = Number(process.env.PORT || 3000);
app.listen(port, "127.0.0.1", () => console.error(`mcp-api-starter on http://127.0.0.1:${port}/mcp`));
