#!/usr/bin/env node
// Local use (Claude Desktop, Claude Code, Cursor...): the client starts this process and talks over stdin/stdout.
// Never print to stdout here: it is the protocol channel. Log to stderr.
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./server.js";

await createServer().connect(new StdioServerTransport());
console.error("mcp-api-starter running on stdio");
