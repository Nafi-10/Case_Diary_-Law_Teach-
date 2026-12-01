import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("../../", import.meta.url));
const sourceRoot = join(root, "src");
const publicRoot = join(root, "public");

function filesIn(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return filesIn(path);
    return entry.isFile() ? [path] : [];
  });
}

const publicFiles = filesIn(publicRoot);
const browserFiles = [
  join(root, "index.html"),
  ...filesIn(sourceRoot).filter(
    (path) =>
      !/(?:^|[/\\])test[/\\]|\.(?:test|spec|d)\.[cm]?[jt]sx?$/i.test(path),
  ),
  ...publicFiles,
].filter((path) => /\.(?:[cm]?[jt]sx?|css|json|html?|svg|txt)$/i.test(path));

function memberName(node) {
  if (ts.isIdentifier(node)) return node.text;
  if (ts.isPropertyAccessExpression(node)) return node.name.text;
  if (
    ts.isElementAccessExpression(node) &&
    ts.isStringLiteralLike(node.argumentExpression)
  )
    return node.argumentExpression.text;
}

function inspectCode(path, text) {
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const findings = [];
  function report(node, rule) {
    const line =
      file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1;
    findings.push(relative(root, path) + ":" + line + " — " + rule);
  }
  function visit(node) {
    if (
      ts.isJsxAttribute(node) &&
      ["dangerouslySetInnerHTML", "srcDoc"].includes(node.name.getText(file))
    )
      report(node, "raw HTML attribute");
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      if (node.tagName.getText(file) === "iframe") {
        const sandbox = node.attributes.properties.find(
          (attr) =>
            ts.isJsxAttribute(attr) && attr.name.getText(file) === "sandbox",
        );
        if (
          !sandbox?.initializer ||
          !ts.isStringLiteral(sandbox.initializer) ||
          sandbox.initializer.text !== ""
        )
          report(node, "document frame requires an empty sandbox");
      }
    }
    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
      node.operatorToken.kind <= ts.SyntaxKind.LastAssignment &&
      ["innerHTML", "outerHTML", "srcdoc"].includes(memberName(node.left))
    )
      report(node, "raw document markup assignment");
    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      const method = memberName(node.expression);
      if (
        [
          "eval",
          "Function",
          "insertAdjacentHTML",
          "createContextualFragment",
        ].includes(method)
      )
        report(node, "string evaluation or unescaped markup");
      if (
        ["document.write", "document.writeln"].includes(
          node.expression.getText(file),
        )
      )
        report(node, "raw document write");
    }
    let module;
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node))
      module = node.moduleSpecifier;
    if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        memberName(node.expression) === "require")
    )
      module = node.arguments[0];
    if (
      module &&
      ts.isStringLiteralLike(module) &&
      /^(?:node:|(?:pg|pg-native|postgres|child_process|fs)(?:\/|$))/.test(
        module.text,
      )
    )
      report(node, "server-only module in browser code");
    ts.forEachChild(node, visit);
  }
  visit(file);
  return findings;
}

const clientCredentialPatterns = [
  ["private key marker", /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/],
  [
    "credential-bearing PostgreSQL URL",
    /\bpostgres(?:ql)?:\/\/[^/\s:@?#]+:[^/\s@?#]+@/i,
  ],
  ["Supabase secret key", /\bsb_secret_[\w-]{16,}/],
  [
    "private Vite environment setting",
    /\bVITE_[A-Z0-9_]*(?:SECRET|PASSWORD|PRIVATE_KEY|SERVICE_ROLE|DATABASE_URL|POSTGRES_URL|ACCESS_TOKEN)[A-Z0-9_]*\b/,
  ],
];

function containsServiceRoleJwt(line) {
  for (const [, payload] of line.matchAll(/\beyJ[\w-]+\.([\w-]+)\.[\w-]+/g)) {
    try {
      if (
        JSON.parse(Buffer.from(payload, "base64url").toString("utf8"))?.role ===
        "service_role"
      )
        return true;
    } catch {
      // An arbitrary dotted string need not be a JWT.
    }
  }
  return false;
}

function credentialFindings(path, text) {
  const findings = [];
  text.split(/\r?\n/).forEach((line, index) => {
    const location = relative(root, path) + ":" + (index + 1) + " — ";
    for (const [label, pattern] of clientCredentialPatterns)
      if (pattern.test(line)) findings.push(location + label);
    if (containsServiceRoleJwt(line))
      findings.push(location + "privileged Supabase JWT");
  });
  return findings;
}

test("browser code uses safe rendering, restricted document frames and client-only imports", () => {
  const findings = browserFiles
    .filter((path) => /\.[cm]?[jt]sx?$/i.test(path))
    .flatMap((path) => inspectCode(path, readFileSync(path, "utf8")));
  assert.deepEqual(findings, []);
});

test("frontend source and public text assets omit recognized private credentials", () => {
  const findings = browserFiles.flatMap((path) =>
    credentialFindings(path, readFileSync(path, "utf8")),
  );
  for (const path of publicFiles) {
    if (/^\.env(?:\.|$)|\.(?:pem|key|p12|pfx)$/i.test(basename(path)))
      findings.push(
        relative(root, path) +
          " — private configuration or key file under public/",
      );
  }
  assert.deepEqual(findings, []);
});

test("production configuration enforces the demo's same-origin policy and isolated previews", () => {
  const config = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8"));
  const allPaths = config.headers.find((entry) => entry.source === "/(.*)");
  assert.ok(allPaths, "expected security headers on all paths");
  const headers = new Map(
    allPaths.headers.map(({ key, value }) => [key.toLowerCase(), value]),
  );
  assert.equal(
    headers.size,
    allPaths.headers.length,
    "duplicate response header",
  );
  const policy = headers.get("content-security-policy");
  assert.ok(policy, "missing Content-Security-Policy");
  const directives = new Map();
  for (const part of policy.split(";").filter((part) => part.trim())) {
    const [directive, ...sources] = part.trim().split(/\s+/);
    const name = directive.toLowerCase();
    assert.ok(!directives.has(name), "duplicate CSP directive: " + name);
    directives.set(name, sources);
  }
  for (const name of [
    "default-src",
    "object-src",
    "base-uri",
    "form-action",
    "frame-ancestors",
  ])
    assert.deepEqual(directives.get(name), ["'none'"], name);
  for (const name of ["script-src", "style-src", "connect-src", "font-src"])
    assert.deepEqual(directives.get(name), ["'self'"], name);
  assert.deepEqual(directives.get("style-src-attr"), ["'unsafe-inline'"]);
  assert.deepEqual(directives.get("frame-src"), ["blob:"]);
  assert.deepEqual(
    [...(directives.get("img-src") ?? [])].sort(),
    ["'self'", "blob:", "data:"].sort(),
  );
  for (const [name, sources] of directives) {
    if (name.startsWith("script-src")) {
      for (const source of sources)
        assert.ok(["'self'", "'none'"].includes(source), name);
    }
  }
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.equal(headers.get("x-frame-options"), "DENY");
  assert.equal(headers.get("referrer-policy"), "no-referrer");
  const permissions = headers
    .get("permissions-policy")
    ?.split(",")
    .map((entry) => entry.trim());
  for (const entry of ["camera=()", "microphone=()", "geolocation=()"])
    assert.ok(permissions?.includes(entry), entry);
});

test("guard diagnostics identify inert examples without reporting their contents", () => {
  const path = join(root, "example.tsx");
  const code =
    'import type { Client } from "pg"; const panel = <iframe title="Example" />;';
  assert.equal(inspectCode(path, code).length, 2);
  assert.deepEqual(
    inspectCode(path, 'const panel = <iframe title="Example" sandbox="" />;'),
    [],
  );
  assert.deepEqual(credentialFindings(path, "VITE_DATABASE_URL"), [
    "example.tsx:1 — private Vite environment setting",
  ]);
  const payload = Buffer.from(
    JSON.stringify({ role: "service_role" }),
  ).toString("base64url");
  assert.deepEqual(
    credentialFindings(path, "eyJ0eXAi." + payload + ".example"),
    ["example.tsx:1 — privileged Supabase JWT"],
  );
});
