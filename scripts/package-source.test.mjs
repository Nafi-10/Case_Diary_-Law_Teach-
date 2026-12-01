import { mkdtemp, mkdir, readFile, rm, writeFile, cp } from "node:fs/promises";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { afterEach, expect, test } from "vitest";
import { unzipSync } from "fflate";
import { packageSource } from "./package-source.mjs";

const temporary = [];
afterEach(async () => {
  await Promise.all(
    temporary
      .splice(0)
      .map((path) => rm(path, { recursive: true, force: true })),
  );
});

test(
  "source archive contains runnable source and tooling without generated or private files",
  { timeout: 30000 },
  async () => {
    const root = await mkdtemp(join(tmpdir(), "case-diary-package-"));
    temporary.push(root);
    const project = fileURLToPath(new URL("../", import.meta.url));
    // Copy the actual public distribution inputs; keep generated artifacts in this fixture only.
    const roots = [
      "src",
      "public",
      "tests",
      "scripts",
      "docs",
      ".github",
      ".vscode",
      "database",
      "tooling",
    ];
    const files = [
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
    ];
    for (const entry of [...roots, ...files])
      await cp(join(project, entry), join(root, entry), { recursive: true });
    const excluded = [
      "node_modules/dependency/index.js",
      "dist/assets/app.js",
      "build-output.log",
      "tsconfig.tsbuildinfo",
      "deliverables/old.zip",
      "docs/superpowers/plans/private.md",
      ".env",
      "src/.env.local",
      "src/old.zip",
      "src/dist/generated.ts",
      "public/tmp/capture.png",
      ".vscode/settings.json",
      ".codex/config.toml",
      "tooling/reports/__pycache__/private.py",
      "docs/reports/private-case.pdf",
    ];
    for (const file of excluded) {
      await mkdir(dirname(join(root, file)), { recursive: true });
      await writeFile(join(root, file), "must not ship");
    }
    const result = await packageSource(root);
    const entries = unzipSync(await readFile(result.destination));
    const names = Object.keys(entries);
    expect(names).toContain("Case-Diary/src/vite-env.d.ts");
    expect(names).toContain("Case-Diary/.github/workflows/ci.yml");
    expect(names).toContain("Case-Diary/playwright.config.ts");
    expect(names).toContain("Case-Diary/.prettierrc");
    expect(names).toContain(
      "Case-Diary/database/migrations/0006_workflows.sql",
    );
    expect(names).toContain("Case-Diary/database/ERD.mmd");
    expect(names).toContain("Case-Diary/database/ERD.html");
    expect(names).toContain("Case-Diary/database/README.md");
    for (const path of [
      ".vscode/mcp.json",
      ".github/skills/vibesec/SKILL.md",
      ".github/skills/vibesec/LICENSE",
      "vercel.json",
      "tooling/mcp/check.mjs",
      "tooling/security/check.test.mjs",
      "tooling/reports/build.py",
      "tooling/reports/guide_updates.json",
      "tooling/reports/database_architecture.py",
      "tooling/reports/requirements.txt",
    ])
      expect(names).toContain(`Case-Diary/${path}`);
    for (const report of [
      "Database-Architecture",
      "Security-Review",
      "Context7-Guide",
    ]) {
      const pdf = entries[`Case-Diary/docs/reports/Case-Diary-${report}.pdf`];
      expect(Buffer.from(pdf).subarray(0, 5).toString()).toBe("%PDF-");
    }
    expect(names.some((name) => name.startsWith("Case-Diary/tests/e2e/"))).toBe(
      true,
    );
    for (const file of excluded)
      expect(names).not.toContain(`Case-Diary/${file}`);
    expect(
      names.every(
        (name) => name.startsWith("Case-Diary/") && !name.includes(".."),
      ),
    ).toBe(true);
    expect(Buffer.from(entries["Case-Diary/package-lock.json"])).toEqual(
      await readFile(join(project, "package-lock.json")),
    );
    // Repackaging cannot accidentally nest the previously generated ZIP.
    expect((await packageSource(root)).files).toBe(result.files);
  },
);
