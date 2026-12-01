import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { preview } from "vite";
import mcp from "playwright-core/lib/utilsBundle";
import workspace from "../../.vscode/mcp.json" with { type: "json" };

// The pinned Playwright release exports the MCP SDK used by its own CLI.
const { Client, StdioClientTransport, StreamableHTTPClientTransport } = mcp;
const root = fileURLToPath(new URL("../../", import.meta.url));

async function checkServer(transport, requiredTools, check) {
  const client = new Client({ name: "workspace-mcp-check", version: "1.0.0" });
  try {
    await client.connect(transport, { timeout: 30000 });
    const { name, version } = client.getServerVersion();
    const { tools } = await client.listTools();
    console.log(
      `${name} ${version} initialized and listed ${tools.length} tools.`,
    );
    for (const tool of requiredTools) {
      assert.ok(
        tools.some((entry) => entry.name === tool),
        `Missing MCP tool: ${tool}`,
      );
    }
    await check(async (name, args = {}) => {
      const result = await client.callTool({ name, arguments: args });
      const text = result.content
        .filter((part) => part.type === "text")
        .map((part) => part.text)
        .join("\n");
      if (result.isError) throw new Error(`${name}: ${text}`);
      return text;
    });
  } finally {
    try {
      if (transport.sessionId) await transport.terminateSession();
    } finally {
      await client.close();
    }
  }
}

async function checkBrowser() {
  const { command, args } = workspace.servers.playwright;
  const transport = new StdioClientTransport({
    command,
    args,
    cwd: root,
    stderr: "inherit",
    env: process.env.PLAYWRIGHT_BROWSERS_PATH
      ? { PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH }
      : {},
  });
  const server = await preview({
    root,
    logLevel: "silent",
    preview: { host: "127.0.0.1", port: 4175, strictPort: true },
  });
  try {
    const tools = [
      "browser_navigate",
      "browser_wait_for",
      "browser_snapshot",
      "browser_console_messages",
      "browser_network_requests",
      "browser_close",
    ];
    await checkServer(transport, tools, async (call) => {
      await call("browser_navigate", { url: "http://127.0.0.1:4175/signin" });
      await call("browser_wait_for", { text: "Open your Advocate workspace" });
      const snapshot = await call("browser_snapshot");
      assert.match(snapshot, /heading "Open your Advocate workspace"/);
      console.log("The sign-in page rendered the Advocate demo entry.");

      const messages = await call("browser_console_messages", {
        level: "error",
      });
      assert.match(
        messages,
        /Errors: 0\b/,
        "Browser console reported errors:\n" + messages,
      );
      console.log(
        messages.split("\n").find((line) => line.includes("Total messages:")),
      );

      const requests = await call("browser_network_requests", { static: true });
      const document = requests
        .split("\n")
        .find((line) => line.includes("/signin => [200]"));
      assert.ok(document, "The sign-in document did not return HTTP 200.");
      assert.doesNotMatch(
        requests,
        /=> \[(?:FAILED|[45]\d\d)\]/,
        "A browser request failed:\n" + requests,
      );
      console.log(document);
      await call("browser_close");
    });
  } finally {
    await server.close();
  }
}

async function checkDocs() {
  const endpoint = new URL(workspace.servers.context7.url);
  assert.equal(
    endpoint.href,
    "https://mcp.context7.com/mcp",
    "The docs check only accepts the official Context7 endpoint.",
  );
  const key = process.env.CONTEXT7_API_KEY?.trim();
  const transport = new StreamableHTTPClientTransport(endpoint, {
    requestInit: {
      redirect: "error",
      headers: key ? { Authorization: `Bearer ${key}` } : {},
    },
  });
  try {
    await checkServer(
      transport,
      ["resolve-library-id", "query-docs"],
      async (call) => {
        // Documentation calls use fixed public inputs, independent of the workspace data.
        const query =
          "How does the Vite preview command serve a production build locally?";
        const libraries = await call("resolve-library-id", {
          libraryName: "Vite",
          query,
        });
        const libraryId = "/vitejs/vite";
        assert.ok(
          libraries.includes(libraryId),
          "Context7 did not resolve Vite.\n" + libraries.slice(0, 400),
        );
        const docs = await call("query-docs", { libraryId, query });
        assert.match(
          docs,
          /vite preview/i,
          "Context7 returned no Vite preview example.\n" + docs.slice(0, 400),
        );
        console.log(
          `Resolved ${libraryId} and retrieved documentation for vite preview.`,
        );
      },
    );
  } catch (error) {
    const details = [error.message, error.cause?.message]
      .filter(Boolean)
      .join(" — ");
    const safeDetails = key ? details.replaceAll(key, "[redacted]") : details;
    let hint = "";
    if (/429|rate.limit|quota/i.test(safeDetails)) {
      hint = key
        ? " Retry after the provider's quota resets."
        : " Retry later or set CONTEXT7_API_KEY privately for your account quota.";
    } else if (
      /401|403|unauthori[sz]ed|api.key|authentication/i.test(safeDetails)
    ) {
      hint =
        " Check the CONTEXT7_API_KEY environment variable used by this process.";
    }
    throw new Error(
      `Context7 (${key ? "account" : "anonymous"}): ${safeDetails}${hint}`,
    );
  }
}

try {
  const mode = process.argv[2];
  if (mode === "browser") await checkBrowser();
  else if (mode === "docs") await checkDocs();
  else throw new Error("Choose browser or docs.");
} catch (error) {
  console.error(error.message);
  if (error.cause) console.error(error.cause.message);
  process.exitCode = 1;
}
