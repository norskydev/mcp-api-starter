# mcp-api-starter

A small, safe starting point for an [MCP](https://modelcontextprotocol.io) server that wraps a REST API, so AI assistants (Claude, ChatGPT, Cursor and others) can use your product.

It ships with three demo tools against [JSONPlaceholder](https://jsonplaceholder.typicode.com). Swap `src/api.ts` and `src/server.ts` for your own API and you have a working server in an afternoon.

## Why another starter

Most MCP examples map every API endpoint to a tool and call it done. That gives the model too many choices and too much power. This one follows a few rules I use on real servers:

1. **A few task-shaped tools, not one per endpoint.** `search_posts` returns short results; `get_post` returns the full thing. The model picks better from a short list.
2. **Say what writes.** Every tool has `annotations` (`readOnlyHint`, `destructiveHint`), so clients can ask the user before anything changes.
3. **Errors the model can act on.** A 404 comes back as "Not found. Search first to get a valid id", with `isError: true`, instead of a crashed request.
4. **The user's own credentials.** Over HTTP, each request carries the user's token and every API call runs with it. No shared admin key that lets one user reach another user's data.
5. **Retries and timeouts in one place.** `src/api.ts` retries 429 and 5xx (honouring `Retry-After`) and times out slow calls.

## Run it

```bash
npm install
npm run build
npm test            # starts the server over stdio and calls a tool
```

**Local (stdio):** add it to your client's MCP config:

```json
{
  "mcpServers": {
    "my-api": {
      "command": "node",
      "args": ["/path/to/mcp-api-starter/dist/stdio.js"],
      "env": { "API_BASE_URL": "https://api.example.com", "API_KEY": "..." }
    }
  }
}
```

**Remote (Streamable HTTP):** `PORT=3000 npm run start:http` serves `POST /mcp`, stateless, bound to 127.0.0.1. Put it behind your reverse proxy with TLS. Requests without `Authorization: Bearer <token>` get a 401, and there is a simple per-token rate limit.

For a public server, raw tokens are not enough: put an OAuth 2.1 authorization server in front, as the [MCP authorization spec](https://modelcontextprotocol.io/specification/2025-06-18/basic/authorization) describes, so users connect without pasting keys.

## Configuration

| Variable | Default | What it does |
|---|---|---|
| `API_BASE_URL` | JSONPlaceholder | The API you are wrapping |
| `API_KEY` | none | Credential for stdio mode (HTTP mode uses each caller's token) |
| `API_TIMEOUT_MS` | 10000 | Per-request timeout |
| `PORT` | 3000 | HTTP mode port |

## Layout

```
src/api.ts      HTTP client: auth, timeout, retries, errors
src/server.ts   the tools (edit this)
src/stdio.ts    local transport
src/http.ts     remote transport: bearer auth, rate limit, stateless
test/           a stdio round trip with the official client
```

## Need one built for your product?

I build production MCP servers (remote hosting, OAuth, tests, directory listing): [norsky.dev/services/mcp-server-development](https://norsky.dev/services/mcp-server-development).

## License

MIT
