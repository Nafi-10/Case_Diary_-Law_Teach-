# Case Diary development tools

Use Microsoft Playwright MCP to inspect a running local Case Diary page. Use Context7 to look up published library documentation while working on the project. Both integrations run on the developer side. The Case Diary frontend works offline after its assets load.

## Start in VS Code

1. Open the folder containing `package.json`. From its terminal, install the locked dependencies and Playwright's matching Chromium.

   ```sh
   npm ci
   npx playwright install chromium
   npm run dev -- --strictPort
   ```

2. Keep the Vite terminal running. In the Command Palette, select **MCP: List Servers**. Start `playwright` and `context7` from the workspace configuration. Both entries are in [the VS Code configuration](../../.vscode/mcp.json).
3. In **Chat: Open Customizations → Tools**, or **Configure Tools** in a Local chat, select the tools for the task. For normal UI debugging select navigation, snapshot, console, network, click and screenshot. Deselect `browser_run_code_unsafe`, `browser_evaluate` and page-provided tools. The first of these executes JavaScript in the server process. [VS Code tool selection](https://code.visualstudio.com/docs/agents/run/tools)
4. Try `Use Playwright to open http://127.0.0.1:5173/signin. Report the main heading, console errors and the document response status.` A fresh English session shows **Open your Advocate workspace**.

Windows PowerShell users can invoke `npm.cmd` and `npx.cmd`. Linux machines that need browser system libraries can use `npx playwright install --with-deps chromium`. Playwright MCP launches through the installed `@playwright/test` 1.64.1 CLI's `mcp` subcommand, directly over standard input and output. [Microsoft Playwright MCP](https://playwright.dev/mcp/configuration/options) · [VS Code MCP configuration](https://code.visualstudio.com/docs/agents/reference/mcp-configuration)

## Connect Codex to this checkout

From the project root, run the first command to review the two generated TOML tables, then the second to install them in this project's `.codex/config.toml`.

```sh
npm run --silent mcp:codex-config
npm run --silent mcp:codex-config -- --install
```

If a project config already exists, the installer stops. Merge the displayed `[mcp_servers.playwright]` and `[mcp_servers.context7]` tables into the existing file, updating any matching tables once. The generator uses the current checkout's absolute path. Run it again after moving the folder or extracting the ZIP elsewhere.

Open this folder as a trusted project in Codex. Start a new session and use `/mcp` to inspect active connections. The generated project profile disables arbitrary JavaScript execution tools for Playwright and enables the two documentation lookup tools for Context7. [OpenAI MCP configuration](https://developers.openai.com/codex/mcp) · [OpenAI project config and trust](https://developers.openai.com/codex/config-basic)

## Browser diagnostics

The [browser configuration](playwright.json) starts a fresh, headless Chromium profile in English, with a 1440 × 900 viewport and the Asia/Dhaka timezone. Browser requests are scoped to the local QA origins `127.0.0.1` and `localhost` on ports 5173 and 4175 over HTTP. Playwright describes this allowlist as a convenience guardrail and documents its redirect limitations. Each MCP session has its own browser storage. Page-provided WebMCP tools are disabled. Automatically named output goes into the ignored `tmp/playwright-mcp/` folder. Use a path inside that folder when explicitly naming a screenshot. [Playwright configuration](https://playwright.dev/mcp/configuration/options)

```sh
npm run mcp:check:browser
```

The command builds the app, starts its own preview at `http://127.0.0.1:4175`, initializes the MCP server, and checks the sign-in heading, browser console and HTTP responses. It closes the browser and preview on exit. Keep port 4175 free and run this check separately from `npm run test:e2e`, which uses the same port. An interactive dev server can keep running on 5173.

## Look up public library documentation

Ask `Use Context7 to resolve Vite and find the command for previewing a production build locally.` Context7 first calls `resolve-library-id` and then `query-docs` with a matching ID such as `/vitejs/vite`. For a version-sensitive question, give the installed library version and select a matching documented version when offered. Use the local README, source and database guide for Case Diary's own behavior. Keep case names, case numbers, uploaded files, credentials and private source out of hosted queries. [Context7 tools](https://context7.com/docs/resources/all-clients)

```sh
npm run mcp:check:docs
```

This initializes the official HTTPS endpoint, verifies the two tool names and requests a public Vite preview example. Anonymous access worked during verification. The check reports connectivity, authentication and quota failures. With a privately supplied `CONTEXT7_API_KEY` in the launching environment, it uses the key as a bearer token. Credentials belong in that environment. [Context7 authentication and quotas](https://context7.com/docs/resources/troubleshooting)

For a keyed Codex connection, use `npm run --silent mcp:codex-config -- --with-key` and merge the generated tables. The output includes the environment variable's name. For VS Code, start the editor with the variable available and add `"headers": { "Authorization": "Bearer ${env:CONTEXT7_API_KEY}" }` to the `context7` server entry. A rate-limited anonymous lookup can be retried after the provider's quota resets. [Context7 client options](https://context7.com/docs/resources/all-clients)
