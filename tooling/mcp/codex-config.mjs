import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import workspace from "../../.vscode/mcp.json" with { type: "json" };

const root = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const { playwright, context7 } = workspace.servers;
const flags = process.argv.slice(2);
for (const flag of flags) {
  if (!["--with-key", "--install"].includes(flag))
    throw new Error(`Unknown option: ${flag}`);
}

// An absolute cwd also works when the editor opens a terminal in a subfolder.
const config = `[mcp_servers.playwright]
command = ${JSON.stringify(playwright.command)}
args = ${JSON.stringify(playwright.args)}
cwd = ${JSON.stringify(root)}
disabled_tools = ["browser_run_code_unsafe", "browser_evaluate", "browser_webmcp_call", "browser_webmcp_list"]

[mcp_servers.context7]
url = ${JSON.stringify(context7.url)}
enabled_tools = ["resolve-library-id", "query-docs"]
${flags.includes("--with-key") ? 'bearer_token_env_var = "CONTEXT7_API_KEY"\n' : ""}`;

if (flags.includes("--install")) {
  const destination = join(root, ".codex", "config.toml");
  await mkdir(dirname(destination), { recursive: true });
  try {
    await writeFile(destination, config, { flag: "wx", mode: 0o600 });
    console.log(`Wrote ${destination}`);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    console.error(
      "The project already has .codex/config.toml. Run without --install and merge the two server tables into that file.",
    );
    process.exitCode = 1;
  }
} else {
  process.stdout.write(config);
}
