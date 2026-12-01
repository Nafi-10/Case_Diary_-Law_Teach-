import { lstat, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { unzipSync, zipSync } from "fflate";

const rootFiles = [
  "package.json",
  "package-lock.json",
  "index.html",
  "README.md",
  "AGENTS.md",
  "vercel.json",
  "tsconfig.json",
  "vite.config.ts",
  "vitest.config.ts",
  "playwright.config.ts",
  "eslint.config.js",
  ".gitignore",
  ".prettierrc",
  ".prettierignore",
  ".github/workflows/ci.yml",
  ".vscode/mcp.json",
  ".github/skills/vibesec/SKILL.md",
  ".github/skills/vibesec/LICENSE",
  "docs/reports/Case-Diary-Database-Architecture.pdf",
  "docs/reports/Case-Diary-Security-Review.pdf",
  "docs/reports/Case-Diary-Context7-Guide.pdf",
  "docs/verification.md",
  "docs/sample-upload.txt",
  "docs/screenshots/dashboard-highlighted.jpg",
  "docs/screenshots/cases-highlighted.jpg",
  "docs/screenshots/about-desktop.jpg",
  "docs/screenshots/public-pricing-advocates.jpg",
];
const sourceFolders = [
  "src",
  "public",
  "tests",
  "scripts",
  "database",
  "tooling",
];
const allowedExtensions =
  /\.(?:tsx?|jsx?|mjs|py|css|json|md|mmd|sql|txt|html|svg|png|jpe?g|webp|gif|ico|woff2?|ttf|otf)$/i;
const excludedPart =
  /^(?:node_modules|dist|deliverables|tmp|coverage|playwright-report|test-results|superpowers|__pycache__|\.git|\.agents|\.codex|\.env.*)$/i;

export async function packageSource(root) {
  const entries = {};
  async function add(relative) {
    const path = join(root, relative);
    const stat = await lstat(path);
    if (stat.isSymbolicLink()) {
      throw new Error(`Refusing to package symbolic link: ${relative}`);
    }
    if (!stat.isFile()) throw new Error(`Expected a source file: ${relative}`);
    entries[`Case-Diary/${relative}`] = new Uint8Array(await readFile(path));
  }
  async function walk(relative) {
    const stat = await lstat(join(root, relative));
    if (stat.isSymbolicLink()) {
      throw new Error(`Refusing to package symbolic link: ${relative}`);
    }
    for (const item of await readdir(join(root, relative), {
      withFileTypes: true,
    })) {
      if (excludedPart.test(item.name)) continue;
      const child = `${relative}/${item.name}`;
      if (item.isSymbolicLink())
        throw new Error(`Refusing to package symbolic link: ${child}`);
      if (item.isDirectory()) await walk(child);
      else if (item.isFile() && allowedExtensions.test(item.name))
        await add(child);
    }
  }
  for (const file of rootFiles) await add(file);
  for (const folder of sourceFolders) await walk(folder);
  const archive = zipSync(entries, { level: 6 });
  // Verify the actual ZIP, including bytes, before publishing the deliverable.
  const unpacked = unzipSync(archive);
  if (Object.keys(unpacked).length !== Object.keys(entries).length) {
    throw new Error("Archive verification failed: file count differs.");
  }
  for (const [name, data] of Object.entries(entries)) {
    if (
      !unpacked[name] ||
      !Buffer.from(data).equals(Buffer.from(unpacked[name]))
    ) {
      throw new Error(`Archive verification failed: ${name}`);
    }
  }
  const destination = join(root, "deliverables", "Case-Diary-Source.zip");
  await mkdir(dirname(destination), { recursive: true });
  await writeFile(destination, archive);
  return {
    destination,
    files: Object.keys(entries).length,
    bytes: archive.length,
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const result = await packageSource(root);
  console.log(
    `Created ${result.destination}\n${result.files} verified source files; ${(result.bytes / 1024 / 1024).toFixed(2)} MiB.`,
  );
}
