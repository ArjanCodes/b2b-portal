import fs from "node:fs";
import path from "node:path";
import ts from "@typescript/typescript6";
import { describe, expect, it } from "vitest";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");
const SRC_ROOT = path.join(REPO_ROOT, "src");
const FEATURES_ROOT = path.join(SRC_ROOT, "features");
const LIB_DB_PATH = path.join(SRC_ROOT, "lib", "db.ts");
const LIB_STRIPE_PATH = path.join(SRC_ROOT, "lib", "integrations", "stripe.ts");
const LIB_TEAMS_PATH = path.join(SRC_ROOT, "lib", "integrations", "teams.ts");

const MODEL_OWNERS: Record<string, string> = {
  user: "auth",
  session: "auth",
  emailVerificationCode: "auth",
  passwordResetToken: "auth",
  twoFactorAttempt: "auth",
  invitation: "organizations",
  organization: "organizations",
  course: "courses",
  learner: "learners",
  seat: "seats",
  invoiceFulfillment: "billing",
  invoiceLineFulfillment: "billing",
  event: "events",
};

const MEMBER_ORGANIZATION_ACTIONS: Record<string, string> = {
  "src/features/learners/actions.ts#createLearnerAction":
    "Any organization member can create learners",
  "src/features/learners/actions.ts#bulkCreateLearnersAction":
    "Any organization member can bulk-create learners",
  "src/features/learners/actions.ts#deleteLearnerAction":
    "Any organization member can delete learners",
  "src/features/learners/actions.ts#updateLearnerDetailsAction":
    "Any organization member can edit learner details",
  "src/features/learners/actions.ts#assignSeatToLearnerAction":
    "Any organization member can assign seats to learners",
  "src/features/learners/actions.ts#unassignSeatFromLearnerAction":
    "Any organization member can unassign seats from learners",
  "src/features/seats/actions.ts#assignSeatAction":
    "Any organization member can assign course seats",
  "src/features/seats/actions.ts#bulkSeatAssignmentAction":
    "Any organization member can bulk-assign course seats",
  "src/features/seats/actions.ts#unassignSeatAction":
    "Any organization member can unassign course seats",
  "src/features/orders/actions.ts#createOrderAction":
    "Ordering is open to active organization members until gated separately",
  "src/features/orders/actions.ts#validatePromoCodeAction":
    "Read-only promo code lookup during order entry",
  "src/features/quotes/actions.ts#createCustomerQuoteAction":
    "Quoting is open to active organization members until gated separately, like ordering",
  "src/features/quotes/actions.ts#acceptCustomerQuoteAction":
    "Accepting a quote is open to active organization members until gated separately, like ordering",
  "src/features/quotes/actions.ts#declineCustomerQuoteAction":
    "Declining a quote is open to active organization members until gated separately, like ordering",
};

const NON_ADMIN_ORG_CLIENTS = new Set([
  "organizationActionClient",
  "activeOrganizationActionClient",
]);

function rootOfChain(expr: ts.Expression): ts.Expression {
  let current: ts.Expression = expr;
  while (
    ts.isCallExpression(current) ||
    ts.isPropertyAccessExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

type MemberActionInfo = {
  rel: string;
  line: number;
  name: string;
  client: string;
};

const ADMIN_FIX =
  "If it changes money or access, switch to `organizationAdminActionClient` or `activeOrganizationAdminActionClient` from '@/lib/safe-action'. Otherwise, opt out explicitly in MEMBER_ORGANIZATION_ACTIONS in src/architecture.test.ts.";

function scanOrganizationActions(rel: string, sourceFile: ts.SourceFile) {
  const actions: MemberActionInfo[] = [];
  const errors: string[] = [];
  const declaredRoots = new Set<ts.Node>();

  for (const stmt of sourceFile.statements) {
    if (!ts.isVariableStatement(stmt)) continue;

    for (const decl of stmt.declarationList.declarations) {
      if (
        !ts.isIdentifier(decl.name) ||
        !decl.initializer ||
        !ts.isCallExpression(decl.initializer) ||
        !ts.isPropertyAccessExpression(decl.initializer.expression)
      ) {
        continue;
      }

      const method = decl.initializer.expression.name.text;
      if (method !== "action" && method !== "stateAction") continue;

      const root = rootOfChain(decl.initializer);
      if (!ts.isIdentifier(root) || !NON_ADMIN_ORG_CLIENTS.has(root.text)) {
        continue;
      }

      declaredRoots.add(root);
      const { line } = sourceFile.getLineAndCharacterOfPosition(
        decl.getStart(sourceFile),
      );
      actions.push({
        rel,
        line: line + 1,
        name: decl.name.text,
        client: root.text,
      });
    }
  }

  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node)) {
      const bindings = node.importClause?.namedBindings;
      if (!bindings || !ts.isNamedImports(bindings)) return;
      for (const specifier of bindings.elements) {
        const imported = specifier.propertyName?.text;
        if (!imported || !NON_ADMIN_ORG_CLIENTS.has(imported)) continue;
        const { line } = sourceFile.getLineAndCharacterOfPosition(
          specifier.getStart(sourceFile),
        );
        errors.push(
          `${rel}:${line + 1}: \`${imported}\` allows non-admin members, so import it without an alias (found alias \`${specifier.name.text}\`). ${ADMIN_FIX}`,
        );
      }
      return;
    }
    if (
      ts.isIdentifier(node) &&
      NON_ADMIN_ORG_CLIENTS.has(node.text) &&
      !declaredRoots.has(node)
    ) {
      const { line } = sourceFile.getLineAndCharacterOfPosition(
        node.getStart(sourceFile),
      );
      errors.push(
        `${rel}:${line + 1}: \`${node.text}\` allows non-admin members, so build each action from it directly in a top-level \`export const <name> = ${node.text}...action(...)\`. ${ADMIN_FIX}`,
      );
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);

  return { actions, errors };
}

const toPosix = (filePath: string) => filePath.split(path.sep).join("/");

const toRelative = (filePath: string) =>
  toPosix(path.relative(REPO_ROOT, filePath));

function walkSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkSourceFiles(fullPath));
    } else if (
      /\.(ts|tsx)$/.test(entry.name) &&
      !/\.(test|spec)\.(ts|tsx)$/.test(entry.name)
    ) {
      results.push(fullPath);
    }
  }
  return results.sort();
}

const SOURCE_FILES = walkSourceFiles(SRC_ROOT);
const SOURCE_FILE_SET = new Set(SOURCE_FILES);

const PARSED_FILES = new Map(
  SOURCE_FILES.map((filePath) => {
    const content = fs.readFileSync(filePath, "utf8");
    const scriptKind = filePath.endsWith(".tsx")
      ? ts.ScriptKind.TSX
      : ts.ScriptKind.TS;
    return [
      filePath,
      ts.createSourceFile(
        filePath,
        content,
        ts.ScriptTarget.Latest,
        true,
        scriptKind,
      ),
    ];
  }),
);

type ImportEdge = {
  specifier: string;
  resolved: string | null;
  typeOnly: boolean;
  defaultImportName?: string;
  namespaceImportName?: string;
  namedImportLocals: string[];
};

function resolveModule(fromFile: string, specifier: string): string | null {
  let base: string;
  if (specifier.startsWith("@/")) {
    base = path.join(SRC_ROOT, specifier.slice(2));
  } else if (specifier.startsWith(".")) {
    base = path.resolve(path.dirname(fromFile), specifier);
  } else {
    return null;
  }

  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
  ];

  for (const candidate of candidates) {
    if (SOURCE_FILE_SET.has(candidate)) {
      return candidate;
    }
  }
  return null;
}

function collectImports(filePath: string): ImportEdge[] {
  const sourceFile = PARSED_FILES.get(filePath);
  if (!sourceFile) return [];

  const edges: ImportEdge[] = [];
  for (const stmt of sourceFile.statements) {
    if (
      ts.isImportDeclaration(stmt) &&
      ts.isStringLiteral(stmt.moduleSpecifier)
    ) {
      const specifier = stmt.moduleSpecifier.text;
      const clause = stmt.importClause;
      const namedImportLocals: string[] = [];
      let namespaceImportName: string | undefined;

      if (clause?.namedBindings) {
        if (ts.isNamedImports(clause.namedBindings)) {
          for (const el of clause.namedBindings.elements) {
            namedImportLocals.push(el.name.text);
          }
        } else if (ts.isNamespaceImport(clause.namedBindings)) {
          namespaceImportName = clause.namedBindings.name.text;
        }
      }

      const typeOnly = Boolean(
        clause &&
          (clause.isTypeOnly ||
            (!clause.name &&
              clause.namedBindings &&
              ts.isNamedImports(clause.namedBindings) &&
              clause.namedBindings.elements.length > 0 &&
              clause.namedBindings.elements.every((el) => el.isTypeOnly))),
      );

      edges.push({
        specifier,
        resolved: resolveModule(filePath, specifier),
        typeOnly,
        defaultImportName: clause?.name?.text,
        namespaceImportName,
        namedImportLocals,
      });
    } else if (
      ts.isExportDeclaration(stmt) &&
      stmt.moduleSpecifier &&
      ts.isStringLiteral(stmt.moduleSpecifier)
    ) {
      const specifier = stmt.moduleSpecifier.text;
      edges.push({
        specifier,
        resolved: resolveModule(filePath, specifier),
        typeOnly: stmt.isTypeOnly,
        namedImportLocals: [],
      });
    }
  }

  return edges;
}

const FILE_IMPORTS = new Map(
  SOURCE_FILES.map((filePath) => [filePath, collectImports(filePath)]),
);

function parsePrismaModelDelegates(): string[] {
  const schemaPath = path.join(REPO_ROOT, "prisma", "schema.prisma");
  const schema = fs.readFileSync(schemaPath, "utf8");
  const models: string[] = [];
  for (const match of schema.matchAll(/^model\s+(\w+)\s*\{/gm)) {
    const name = match[1];
    models.push(name[0].toLowerCase() + name.slice(1));
  }
  return models.sort();
}

function featureOf(filePath: string): string | null {
  const rel = toPosix(path.relative(FEATURES_ROOT, filePath));
  if (rel.startsWith("..")) return null;
  const slash = rel.indexOf("/");
  return slash === -1 ? null : rel.slice(0, slash);
}

function findStronglyConnectedComponents(
  nodes: string[],
  adjacency: Map<string, string[]>,
): string[][] {
  let index = 0;
  const indices = new Map<string, number>();
  const lowlink = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const components: string[][] = [];

  function visit(node: string) {
    indices.set(node, index);
    lowlink.set(node, index);
    index += 1;
    stack.push(node);
    onStack.add(node);

    for (const neighbor of adjacency.get(node) ?? []) {
      if (!indices.has(neighbor)) {
        visit(neighbor);
        lowlink.set(
          node,
          Math.min(lowlink.get(node) ?? 0, lowlink.get(neighbor) ?? 0),
        );
      } else if (onStack.has(neighbor)) {
        lowlink.set(
          node,
          Math.min(lowlink.get(node) ?? 0, indices.get(neighbor) ?? 0),
        );
      }
    }

    if (lowlink.get(node) === indices.get(node)) {
      const scc: string[] = [];
      let member: string | undefined;
      do {
        member = stack.pop();
        if (member) {
          onStack.delete(member);
          scc.push(member);
        }
      } while (member && member !== node);

      if (scc.length > 1) {
        components.push(scc.sort());
      }
    }
  }

  for (const node of nodes) {
    if (!indices.has(node)) {
      visit(node);
    }
  }

  return components;
}

describe("repository architecture boundaries", () => {
  it("maps every Prisma model to one owning feature db.ts", () => {
    const schemaModels = parsePrismaModelDelegates();
    const mappedModels = Object.keys(MODEL_OWNERS).sort();

    const missing = schemaModels.filter((model) => !(model in MODEL_OWNERS));
    const stale = mappedModels.filter((model) => !schemaModels.includes(model));

    const errors = [
      ...missing.map(
        (model) =>
          `Model \`${model}\` in prisma/schema.prisma has no owner in MODEL_OWNERS (src/architecture.test.ts). Assign it to its owning feature's db.ts.`,
      ),
      ...stale.map(
        (model) =>
          `Model \`${model}\` in MODEL_OWNERS (src/architecture.test.ts) no longer exists in prisma/schema.prisma. Remove it.`,
      ),
    ];

    expect(errors).toEqual([]);
  });

  it("queries each Prisma model only inside its owning feature db.ts", () => {
    const violations: string[] = [];

    for (const filePath of SOURCE_FILES) {
      const rel = toRelative(filePath);
      if (
        rel.startsWith("src/scripts/") ||
        rel === "src/lib/authenticator.ts"
      ) {
        continue;
      }

      const imports = FILE_IMPORTS.get(filePath) ?? [];
      const dbIdentifiers = new Set<string>();
      for (const imp of imports) {
        if (imp.resolved === LIB_DB_PATH) {
          if (imp.defaultImportName) dbIdentifiers.add(imp.defaultImportName);
          if (imp.namespaceImportName)
            dbIdentifiers.add(imp.namespaceImportName);
          for (const local of imp.namedImportLocals) dbIdentifiers.add(local);
        }
      }

      if (dbIdentifiers.size === 0) continue;

      const sourceFile = PARSED_FILES.get(filePath);
      if (!sourceFile) continue;

      const collectTransactionClients = (node: ts.Node) => {
        if (
          ts.isCallExpression(node) &&
          ts.isPropertyAccessExpression(node.expression) &&
          ts.isIdentifier(node.expression.expression) &&
          dbIdentifiers.has(node.expression.expression.text) &&
          node.expression.name.text === "$transaction"
        ) {
          const [callback] = node.arguments;
          if (
            callback &&
            (ts.isArrowFunction(callback) ||
              ts.isFunctionExpression(callback)) &&
            callback.parameters[0] &&
            ts.isIdentifier(callback.parameters[0].name)
          ) {
            dbIdentifiers.add(callback.parameters[0].name.text);
          }
        }
        ts.forEachChild(node, collectTransactionClients);
      };
      collectTransactionClients(sourceFile);

      const isDbClient = (node: ts.Node) =>
        ts.isIdentifier(node) && dbIdentifiers.has(node.text);

      const modelsAccessed = (node: ts.Node): string[] => {
        if (
          ts.isPropertyAccessExpression(node) &&
          isDbClient(node.expression)
        ) {
          return [node.name.text];
        }
        if (
          ts.isElementAccessExpression(node) &&
          isDbClient(node.expression) &&
          ts.isStringLiteralLike(node.argumentExpression)
        ) {
          return [node.argumentExpression.text];
        }
        if (
          ts.isVariableDeclaration(node) &&
          node.initializer &&
          isDbClient(node.initializer) &&
          ts.isObjectBindingPattern(node.name)
        ) {
          return node.name.elements.flatMap((element) => {
            const key = element.propertyName ?? element.name;
            return ts.isIdentifier(key) || ts.isStringLiteralLike(key)
              ? [key.text]
              : [];
          });
        }
        return [];
      };

      const visit = (node: ts.Node) => {
        for (const model of modelsAccessed(node)) {
          const owner = MODEL_OWNERS[model];
          if (owner) {
            const expectedPath = `src/features/${owner}/db.ts`;
            if (rel !== expectedPath) {
              const { line } = sourceFile.getLineAndCharacterOfPosition(
                node.getStart(sourceFile),
              );
              violations.push(
                `${rel}:${line + 1}: Model \`${model}\` is owned by ${expectedPath}. Import the query from @/features/${owner}/db.`,
              );
            }
          }
        }
        ts.forEachChild(node, visit);
      };

      visit(sourceFile);
    }

    expect(violations).toEqual([]);
  });

  it("imports @/lib/db only in feature db.ts files, scripts, and lib/authenticator.ts", () => {
    const violations: string[] = [];

    for (const filePath of SOURCE_FILES) {
      const rel = toRelative(filePath);
      const allowed =
        /^src\/features\/[^/]+\/db\.ts$/.test(rel) ||
        rel.startsWith("src/scripts/") ||
        rel === "src/lib/authenticator.ts";

      if (allowed) continue;

      const imports = FILE_IMPORTS.get(filePath) ?? [];
      if (imports.some((imp) => imp.resolved === LIB_DB_PATH)) {
        violations.push(
          `${rel}: Do not import @/lib/db outside a feature db.ts file. Move Prisma access to src/features/<domain>/db.ts and import it from @/features/<domain>/db.`,
        );
      }
    }

    expect(violations).toEqual([]);
  });

  it("imports @/lib/integrations/stripe only in feature stripe.ts files, the webhook route, and scripts", () => {
    const violations: string[] = [];

    for (const filePath of SOURCE_FILES) {
      const rel = toRelative(filePath);
      const allowed =
        /^src\/features\/[^/]+\/stripe\.ts$/.test(rel) ||
        rel === "src/app/api/stripe/route.ts" ||
        rel.startsWith("src/scripts/");

      if (allowed) continue;

      const imports = FILE_IMPORTS.get(filePath) ?? [];
      if (imports.some((imp) => imp.resolved === LIB_STRIPE_PATH)) {
        violations.push(
          `${rel}: Do not import @/lib/integrations/stripe directly. Add a wrapper in src/features/<domain>/stripe.ts and import it from @/features/<domain>/stripe.`,
        );
      }
    }

    expect(violations).toEqual([]);
  });

  it("imports @/lib/integrations/teams only in src/features/events/core.ts", () => {
    const violations: string[] = [];

    for (const filePath of SOURCE_FILES) {
      const rel = toRelative(filePath);
      if (rel === "src/features/events/core.ts") continue;

      const imports = FILE_IMPORTS.get(filePath) ?? [];
      if (imports.some((imp) => imp.resolved === LIB_TEAMS_PATH)) {
        violations.push(
          `${rel}: Do not import @/lib/integrations/teams directly. Record an event with recordEvent() from @/features/events/core.`,
        );
      }
    }

    expect(violations).toEqual([]);
  });

  it("forbids feature-root index.ts and index.tsx barrels", () => {
    const violations: string[] = [];

    for (const entry of fs.readdirSync(FEATURES_ROOT, {
      withFileTypes: true,
    })) {
      if (!entry.isDirectory()) continue;
      for (const barrel of ["index.ts", "index.tsx"]) {
        const candidate = path.join(FEATURES_ROOT, entry.name, barrel);
        if (fs.existsSync(candidate)) {
          violations.push(
            `Feature-root barrel src/features/${entry.name}/${barrel} is forbidden. Import the specific file directly (e.g. @/features/${entry.name}/core).`,
          );
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("has no runtime import cycles across src/ and no cross-feature import cycles", () => {
    const runtimeAdj = new Map<string, string[]>();
    const fullAdj = new Map<string, string[]>();

    for (const filePath of SOURCE_FILES) {
      const imports = FILE_IMPORTS.get(filePath) ?? [];
      runtimeAdj.set(
        filePath,
        imports
          .filter((imp) => !imp.typeOnly && imp.resolved !== null)
          .map((imp) => imp.resolved as string),
      );
      fullAdj.set(
        filePath,
        imports
          .filter((imp) => imp.resolved !== null)
          .map((imp) => imp.resolved as string),
      );
    }

    const runtimeCycles = findStronglyConnectedComponents(
      SOURCE_FILES,
      runtimeAdj,
    ).map(
      (scc) =>
        `Runtime import cycle: ${scc.map(toRelative).join(" <-> ")}. Break the cycle by moving shared code to a leaf module.`,
    );

    const crossFeatureCycles = findStronglyConnectedComponents(
      SOURCE_FILES,
      fullAdj,
    )
      .filter((scc) => {
        const features = new Set(
          scc.map(featureOf).filter((f): f is string => f !== null),
        );
        return features.size > 1;
      })
      .map(
        (scc) =>
          `Cross-feature import cycle: ${scc.map(toRelative).join(" <-> ")}. Keep cross-feature imports pointed at leaf modules such as db.ts or stripe.ts.`,
      );

    expect([...runtimeCycles, ...crossFeatureCycles]).toEqual([]);
  });

  it("keeps xlsx pinned to the SheetJS CDN URL in package.json", () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, "package.json"), "utf8"),
    ) as { dependencies?: Record<string, string> };

    const xlsxVersion = pkg.dependencies?.xlsx;
    expect(
      xlsxVersion?.startsWith("https://cdn.sheetjs.com/"),
      `package.json dependency "xlsx" must point to https://cdn.sheetjs.com/... instead of npm (found: ${String(xlsxVersion)}).`,
    ).toBe(true);
  });

  it("keeps Playwright configured for serial execution (workers: 1, fullyParallel: false)", () => {
    const configPath = path.join(REPO_ROOT, "playwright.config.ts");
    const content = fs.readFileSync(configPath, "utf8");
    const sourceFile = ts.createSourceFile(
      configPath,
      content,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TS,
    );

    let configObject: ts.ObjectLiteralExpression | undefined;
    const findConfig = (node: ts.Node) => {
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === "defineConfig" &&
        node.arguments.length > 0 &&
        ts.isObjectLiteralExpression(node.arguments[0])
      ) {
        configObject = node.arguments[0];
        return;
      }
      ts.forEachChild(node, findConfig);
    };
    findConfig(sourceFile);

    expect(
      configObject,
      "playwright.config.ts must pass an object literal to defineConfig(...).",
    ).toBeDefined();

    const readProp = (name: string) =>
      configObject?.properties.find(
        (prop): prop is ts.PropertyAssignment =>
          ts.isPropertyAssignment(prop) &&
          ts.isIdentifier(prop.name) &&
          prop.name.text === name,
      )?.initializer;

    const fullyParallel = readProp("fullyParallel");
    const workers = readProp("workers");

    expect(
      fullyParallel?.kind === ts.SyntaxKind.FalseKeyword,
      "playwright.config.ts must set `fullyParallel: false` because all E2E specs share one app, database, and fake server.",
    ).toBe(true);
    expect(
      workers !== undefined &&
        ts.isNumericLiteral(workers) &&
        workers.text === "1",
      "playwright.config.ts must set `workers: 1` because all E2E specs share one app, database, and fake server.",
    ).toBe(true);
  });

  it("requires every organization action to use an admin gate or opt out explicitly", () => {
    const foundMemberActions = new Map<string, MemberActionInfo>();
    const errors: string[] = [];

    for (const filePath of SOURCE_FILES) {
      const rel = toRelative(filePath);
      if (rel === "src/lib/safe-action.ts") continue;

      const sourceFile = PARSED_FILES.get(filePath);
      if (!sourceFile) continue;

      const scan = scanOrganizationActions(rel, sourceFile);
      errors.push(...scan.errors);
      for (const info of scan.actions) {
        foundMemberActions.set(`${rel}#${info.name}`, info);
      }
    }

    for (const [key, info] of foundMemberActions) {
      if (!(key in MEMBER_ORGANIZATION_ACTIONS)) {
        errors.push(
          `${info.rel}:${info.line}: Action \`${info.name}\` uses \`${info.client}\`, which allows non-admin members. ${ADMIN_FIX}`,
        );
      }
    }

    for (const key of Object.keys(MEMBER_ORGANIZATION_ACTIONS)) {
      if (!foundMemberActions.has(key)) {
        errors.push(
          `MEMBER_ORGANIZATION_ACTIONS entry \`${key}\` in src/architecture.test.ts no longer matches a non-admin organization action. Remove it.`,
        );
      }
    }

    expect(errors).toEqual([]);
  });

  it("rejects an aliased import of a non-admin organization client", () => {
    const source = ts.createSourceFile(
      "fixture.ts",
      [
        'import { organizationActionClient as orgClient } from "@/lib/safe-action";',
        "export const editBillingAction = orgClient.inputSchema(schema).action(async () => {});",
      ].join("\n"),
      ts.ScriptTarget.Latest,
      true,
    );

    const scan = scanOrganizationActions(
      "src/features/fixture/actions.ts",
      source,
    );

    expect(scan.errors).toHaveLength(1);
    expect(scan.errors[0]).toContain("organizationActionClient");
    expect(scan.errors[0]).toContain("alias");
  });
});
