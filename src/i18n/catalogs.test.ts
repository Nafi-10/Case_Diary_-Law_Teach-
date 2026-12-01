// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { getSectionGuide } from "../sectionGuides";
import type { SectionGuideContent } from "../sectionGuides";

const sourceRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const catalogRoot = join(sourceRoot, "i18n", "locales", "bn");
const catalogs = Object.fromEntries(
  readdirSync(catalogRoot)
    .filter((file) => file.endsWith(".json"))
    .map((file) => [
      file.slice(0, -5),
      JSON.parse(readFileSync(join(catalogRoot, file), "utf8")) as Record<
        string,
        string
      >,
    ]),
);

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) &&
      !/\.(test|spec|d)\.tsx?$/.test(entry.name)
      ? [path]
      : [];
  });
}

function parseSource(file: string, text = readFileSync(file, "utf8")) {
  return ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
}

/** Only possible string results, never strings used in a conditional's predicate. */
function literalResults(node: ts.Node | undefined): string[] {
  if (!node) return [];
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
    return [node.text];
  if (
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node)
  ) {
    return literalResults(node.expression);
  }
  if (ts.isConditionalExpression(node)) {
    return [
      ...literalResults(node.whenTrue),
      ...literalResults(node.whenFalse),
    ];
  }
  if (ts.isArrayLiteralExpression(node))
    return node.elements.flatMap(literalResults);
  if (
    ts.isBinaryExpression(node) &&
    [
      ts.SyntaxKind.BarBarToken,
      ts.SyntaxKind.QuestionQuestionToken,
      ts.SyntaxKind.AmpersandAmpersandToken,
    ].includes(node.operatorToken.kind)
  ) {
    return [...literalResults(node.left), ...literalResults(node.right)];
  }
  return [];
}

function objectProperty(node: ts.Node | undefined, name: string) {
  if (!node || !ts.isObjectLiteralExpression(node)) return undefined;
  return node.properties.find(
    (property) =>
      ts.isPropertyAssignment(property) &&
      (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) &&
      property.name.text === name,
  ) as ts.PropertyAssignment | undefined;
}

function scopeOf(node: ts.Node): ts.Node {
  let scope = node.parent;
  while (
    scope &&
    !ts.isBlock(scope) &&
    !ts.isFunctionLike(scope) &&
    !ts.isSourceFile(scope)
  )
    scope = scope.parent;
  return scope;
}

type TranslationUse = {
  namespaces: string[];
  keys: string[];
  location: string;
  hasDefault: boolean;
};

function inspectTranslations(source: ts.SourceFile) {
  const bindings = new Map<ts.Node, Map<string, string[]>>();
  const namespaces = new Set<string>();
  const uses: TranslationUse[] = [];
  const register = (node: ts.Node, name: string, names: string[]) => {
    const scope = scopeOf(node);
    if (!bindings.has(scope)) bindings.set(scope, new Map());
    bindings.get(scope)!.set(name, names);
    names.forEach((namespace) => namespaces.add(namespace));
  };
  const resolve = (node: ts.Node, name: string): string[] => {
    let parent: ts.Node | undefined = node;
    while (parent) {
      const bound = bindings.get(parent)?.get(name);
      if (bound) return bound;
      parent = parent.parent;
    }
    return ["common"];
  };
  const location = (node: ts.Node) =>
    `${relative(sourceRoot, source.fileName).replaceAll("\\", "/")}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}`;
  const gather = (node: ts.Node) => {
    if (
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      ts.isCallExpression(node.initializer) &&
      node.initializer.expression.getText(source) === "useTranslation"
    ) {
      const names = literalResults(node.initializer.arguments[0]);
      const requested = names.length ? names : ["common"];
      requested.forEach((namespace) => namespaces.add(namespace));
      if (ts.isObjectBindingPattern(node.name)) {
        for (const element of node.name.elements) {
          if (
            (element.propertyName?.getText(source) ??
              element.name.getText(source)) === "t" &&
            ts.isIdentifier(element.name)
          ) {
            const mode = literalResults(
              objectProperty(node.initializer.arguments[1], "nsMode")
                ?.initializer,
            )[0];
            register(
              node,
              element.name.text,
              mode === "fallback" ? requested : [requested[0]],
            );
          }
        }
      }
    }
    // Translation helpers receive a namespace-typed t instead of calling the hook.
    if (
      ts.isParameter(node) &&
      ts.isIdentifier(node.name) &&
      node.type &&
      ts.isTypeReferenceNode(node.type) &&
      node.type.typeName.getText(source) === "TFunction"
    ) {
      const argument = node.type.typeArguments?.[0];
      const names =
        argument && ts.isLiteralTypeNode(argument)
          ? literalResults(argument.literal)
          : [];
      register(node, node.name.text, names.length ? names : ["common"]);
    }
    ts.forEachChild(node, gather);
  };
  gather(source);
  const inspect = (node: ts.Node) => {
    if (ts.isCallExpression(node)) {
      const expression = node.expression;
      const name = ts.isIdentifier(expression) ? expression.text : undefined;
      const bound =
        name &&
        (() => {
          let parent: ts.Node | undefined = node;
          while (parent) {
            if (bindings.get(parent)?.has(name)) return true;
            parent = parent.parent;
          }
          return false;
        })();
      if (
        bound ||
        name === "t" ||
        (ts.isPropertyAccessExpression(expression) &&
          expression.name.text === "t" &&
          expression.expression.getText(source) === "i18n")
      ) {
        const explicit = literalResults(
          objectProperty(node.arguments[1], "ns")?.initializer,
        );
        const selected = explicit.length
          ? explicit
          : resolve(node, name ?? "t");
        selected.forEach((namespace) => namespaces.add(namespace));
        uses.push({
          namespaces: selected,
          keys: literalResults(node.arguments[0]),
          location: location(node),
          hasDefault: Boolean(
            objectProperty(node.arguments[1], "defaultValue"),
          ),
        });
      }
    }
    if (
      (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) &&
      node.tagName.getText(source) === "Trans"
    ) {
      const attribute = (name: string) => {
        const attr = node.attributes.properties.find(
          (property) =>
            ts.isJsxAttribute(property) &&
            property.name.getText(source) === name,
        );
        if (!attr || !ts.isJsxAttribute(attr)) return undefined;
        return attr.initializer && ts.isJsxExpression(attr.initializer)
          ? attr.initializer.expression
          : attr.initializer;
      };
      const explicit = literalResults(attribute("ns"));
      const translator = attribute("t");
      const selected = explicit.length
        ? explicit
        : resolve(
            node,
            translator && ts.isIdentifier(translator) ? translator.text : "t",
          );
      selected.forEach((namespace) => namespaces.add(namespace));
      uses.push({
        namespaces: selected,
        keys: literalResults(attribute("i18nKey")),
        location: location(node),
        hasDefault: Boolean(attribute("defaults")),
      });
    }
    ts.forEachChild(node, inspect);
  };
  inspect(source);
  return { namespaces: [...namespaces], uses };
}

const inspections = sourceFiles(sourceRoot).map((file) =>
  inspectTranslations(parseSource(file)),
);
const translated = (key: string, namespaces: string[]) =>
  [...namespaces, "common"].some((namespace) =>
    Object.hasOwn(catalogs[namespace] ?? {}, key),
  );
const placeholders = (text: string) =>
  [
    ...new Set(
      [...text.matchAll(/\{\{\s*-?\s*([^},]+)(?:,[^}]*)?\s*\}\}/g)].map(
        (match) => match[1].trim(),
      ),
    ),
  ].sort();

function guideStrings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(guideStrings);
  if (value && typeof value === "object")
    return Object.values(value).flatMap(guideStrings);
  return [];
}

const guideModules = import.meta.glob<Record<string, SectionGuideContent>>(
  "../data/sectionGuides/*.ts",
  { eager: true },
);
const guidePaths = [
  "/",
  "/cases",
  "/cases/new",
  "/cases/catalog-check/edit",
  "/cases/catalog-check",
  "/calendar",
  "/reminders",
  "/documents",
  "/tasks",
  "/reports",
  "/team",
  "/billing",
  "/profile",
  "/settings",
  "/about",
  "/help",
  "/pricing",
];

describe("Bangla translation catalogs", () => {
  it("contains nonempty string translations in every catalog", () => {
    expect(Object.keys(catalogs).length).toBeGreaterThan(0);
    const invalid = Object.entries(catalogs).flatMap(
      ([namespace, messages]) => {
        if (
          !messages ||
          typeof messages !== "object" ||
          Array.isArray(messages) ||
          !Object.keys(messages).length
        )
          return [`${namespace}: empty or invalid catalog`];
        return Object.entries(messages)
          .filter(
            ([key, value]) =>
              !key.trim() || typeof value !== "string" || !value.trim(),
          )
          .map(([key]) => `${namespace}: ${key}`);
      },
    );
    expect(
      invalid,
      "Each catalog entry must have a nonempty key and translation",
    ).toEqual([]);
  });

  it("preserves interpolation variables from every English source key", () => {
    const mismatches = Object.entries(catalogs).flatMap(
      ([namespace, messages]) =>
        Object.entries(messages)
          .filter(
            ([key, value]) =>
              JSON.stringify(placeholders(key)) !==
              JSON.stringify(placeholders(value)),
          )
          .map(
            ([key, value]) =>
              `${namespace}: ${key} [${placeholders(key).join(", ")}] -> [${placeholders(value).join(", ")}]`,
          ),
    );
    expect(
      mismatches,
      "Translations must preserve every interpolation variable",
    ).toEqual([]);
  });

  it("provides a catalog for every namespace requested by the application", () => {
    const required = new Set([
      "common",
      "guides",
      ...inspections.flatMap((inspection) => inspection.namespaces),
    ]);
    expect(
      [...required].filter((namespace) => !Object.hasOwn(catalogs, namespace)),
      "Missing Bangla namespace files",
    ).toEqual([]);
  });

  it("covers literal and conditional t/Trans keys in their namespace or common fallback", () => {
    const missing = inspections
      .flatMap((inspection) => inspection.uses)
      .filter((use) => !use.hasDefault)
      .flatMap((use) =>
        use.keys
          .filter((key) => !translated(key, use.namespaces))
          .map(
            (key) => `${use.location} [${use.namespaces.join(", ")}] ${key}`,
          ),
      );
    expect(
      missing,
      "Missing Bangla translations for static application keys",
    ).toEqual([]);
  });

  it("translates every source guide in the Advocate workspace", () => {
    const sourceGuides = Object.values(guideModules)
      .flatMap(Object.values)
      .filter((guide) => guide && typeof guide.title === "string");
    expect(sourceGuides.length).toBe(guidePaths.length);
    const reached = new Set<SectionGuideContent>();
    for (const path of guidePaths) {
      const guide = getSectionGuide(path);
      expect(guide, `Guide missing for ${path}`).toBeDefined();
      reached.add(guide!);
    }
    expect(
      sourceGuides
        .filter((guide) => !reached.has(guide))
        .map((guide) => guide.title),
      "Every guide data file must be reached through getSectionGuide",
    ).toEqual([]);
    const missing = [...reached].flatMap((guide) =>
      guideStrings(guide)
        .filter((key) => !translated(key, ["guides"]))
        .map((key) => `${guide.title}: ${key}`),
    );
    expect(missing, "Missing guide content translations").toEqual([]);
  });

  it("resolves scoped hook namespaces, explicit overrides and typed helper translators", () => {
    const sample = parseSource(
      join(sourceRoot, "catalog-audit-fixture.tsx"),
      `
      function Example() {
        const { t: translate } = useTranslation(["cases", "documents"]);
        translate(mode === "should not be a key" ? "First branch" : "Second branch");
        translate("Document label", { ns: "documents" });
        translate("Optional fallback", { defaultValue: "Brand name" });
        return <Trans t={translate} ns="calendar" i18nKey={enabled ? "Enabled" : "Disabled"} />;
      }
      function helper(t: TFunction<"guides">) { return t("Guide text"); }
    `,
    );
    const inspection = inspectTranslations(sample);
    expect(
      inspection.uses.map(({ namespaces, keys, hasDefault }) => ({
        namespaces,
        keys,
        hasDefault,
      })),
    ).toEqual([
      {
        namespaces: ["cases"],
        keys: ["First branch", "Second branch"],
        hasDefault: false,
      },
      {
        namespaces: ["documents"],
        keys: ["Document label"],
        hasDefault: false,
      },
      { namespaces: ["cases"], keys: ["Optional fallback"], hasDefault: true },
      {
        namespaces: ["calendar"],
        keys: ["Enabled", "Disabled"],
        hasDefault: false,
      },
      { namespaces: ["guides"], keys: ["Guide text"], hasDefault: false },
    ]);
  });
});
