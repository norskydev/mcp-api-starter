// The tools. Rules this starter follows (see README):
// 1. A few task-shaped tools, not one tool per endpoint.
// 2. Every tool says whether it only reads (annotations), so clients can ask before writes.
// 3. Errors come back as text the model can act on, never as a crashed request.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { api, ApiError } from "./api.js";

type Post = { id: number; userId: number; title: string; body: string };

const text = (value: unknown) => ({
  content: [{ type: "text" as const, text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }],
});

function fail(err: unknown) {
  const msg =
    err instanceof ApiError
      ? err.status === 404
        ? "Not found. Check the id, or search first to get a valid one."
        : err.status === 401 || err.status === 403
          ? "Not allowed: this user's credentials cannot do that."
          : `The API answered ${err.status}. Try again later or narrow the request.`
      : `Request failed: ${(err as Error).message}`;
  return { ...text(msg), isError: true };
}

// token: the caller's own API credential (HTTP transport) or undefined (stdio uses API_KEY).
export function createServer(token?: string) {
  const server = new McpServer({ name: "mcp-api-starter", version: "0.1.0" });

  server.registerTool(
    "search_posts",
    {
      title: "Search posts",
      description: "Find posts by author and/or words in the title. Returns at most `limit` short results (id, title). Use get_post for the full text.",
      inputSchema: {
        userId: z.number().int().positive().optional().describe("Only posts by this author"),
        query: z.string().min(2).optional().describe("Words that must appear in the title"),
        limit: z.number().int().min(1).max(25).default(10),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ userId, query, limit }) => {
      try {
        const qs = userId ? `?userId=${userId}` : "";
        const posts = await api<Post[]>(`/posts${qs}`, {}, token);
        const q = query?.toLowerCase();
        const hits = posts.filter((p) => !q || p.title.toLowerCase().includes(q)).slice(0, limit);
        return text(hits.length ? hits.map(({ id, title }) => ({ id, title })) : "No posts matched.");
      } catch (e) {
        return fail(e);
      }
    },
  );

  server.registerTool(
    "get_post",
    {
      title: "Get a post",
      description: "Get one post with its full text by id.",
      inputSchema: { id: z.number().int().positive() },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        return text(await api<Post>(`/posts/${id}`, {}, token));
      } catch (e) {
        return fail(e);
      }
    },
  );

  server.registerTool(
    "create_post",
    {
      title: "Create a post",
      description: "Create a new post. This writes data: only call it when the user clearly asked to publish something.",
      inputSchema: {
        title: z.string().min(3).max(200),
        body: z.string().min(1).max(5000),
        userId: z.number().int().positive(),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async (input) => {
      try {
        const created = await api<Post>("/posts", { method: "POST", body: JSON.stringify(input) }, token);
        return text({ created: true, id: created.id });
      } catch (e) {
        return fail(e);
      }
    },
  );

  return server;
}
