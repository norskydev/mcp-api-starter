// Starts the built server over stdio and checks the handshake, the tool list and one read call.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

test("lists tools and reads a post", async () => {
  const client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(new StdioClientTransport({ command: "node", args: ["dist/stdio.js"] }));
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), ["create_post", "get_post", "search_posts"]);
  assert.equal(tools.find((t) => t.name === "get_post").annotations.readOnlyHint, true);
  const r = await client.callTool({ name: "get_post", arguments: { id: 1 } });
  assert.ok(!r.isError);
  assert.match(r.content[0].text, /"id": 1/);
  const missing = await client.callTool({ name: "get_post", arguments: { id: 999999 } });
  assert.equal(missing.isError, true);
  await client.close();
});
