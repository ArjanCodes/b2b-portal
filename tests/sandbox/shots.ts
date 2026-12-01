import { mkdir } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { type Browser, chromium } from "@playwright/test";
import { findSidewaysOverflow, VIEWPORTS } from "../helpers/scroll";
import {
  expandToContent,
  openContext,
  readyDemo,
  setTheme,
  THEMES,
  visit,
} from "./browser";

const POOL_SIZE = 8;
const USAGE =
  "Usage: pnpm sandbox:shots --out <absolute dir> [--persona owner] <route>...";

const slugOf = (route: string) =>
  route.replace(/^\/+/, "").replace(/[^a-zA-Z0-9]+/g, "-") || "home";

const parseCli = () => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      out: { type: "string" },
      persona: { type: "string", default: "owner" },
    },
  });
  if (!values.out || !path.isAbsolute(values.out) || positionals.length === 0) {
    console.error(USAGE);
    process.exit(2);
  }
  return {
    out: values.out,
    persona: values.persona ?? "owner",
    routes: positionals,
  };
};

const runPool = async <T>(
  items: T[],
  size: number,
  task: (item: T) => Promise<void>,
) => {
  const queue = [...items];
  const worker = async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) {
      await task(item);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, worker),
  );
};

const main = async () => {
  const startedAt = Date.now();
  const { out, persona, routes } = parseCli();
  const demo = await readyDemo();
  await mkdir(out, { recursive: true });

  const files = new Map<string, string>();
  const problems: string[] = [];
  let browser: Browser | undefined;
  try {
    browser = await chromium.launch();
    const launched = browser;
    const tasks = routes.flatMap((route) =>
      VIEWPORTS.map((viewport) => ({ route, viewport })),
    );

    // One context per page: pages in a shared context share localStorage, so
    // one page's theme switch reaches the others through the storage event.
    await runPool(tasks, POOL_SIZE, async ({ route, viewport }) => {
      const context = await openContext(launched, demo, {
        persona,
        viewport,
        theme: "light",
      });
      const page = await context.newPage();
      try {
        const response = await visit(page, route);
        if (response && response.status() >= 400) {
          problems.push(
            `${route} at ${viewport.name}: HTTP ${response.status()}`,
          );
        }
        const landed = new URL(page.url()).pathname;
        const expected = new URL(route, demo.baseUrl).pathname;
        if (landed !== expected) {
          problems.push(`${route} at ${viewport.name}: landed on ${landed}`);
        }
        await expandToContent(page);
        for (const theme of THEMES) {
          await setTheme(page, theme);
          const file = path.join(
            out,
            `${slugOf(route)}--${viewport.name}--${theme}.png`,
          );
          await page.screenshot({ path: file, fullPage: true });
          files.set(`${route}\0${viewport.name}\0${theme}`, file);
        }
        for (const offender of await findSidewaysOverflow(page)) {
          problems.push(`${route} at ${viewport.name}: ${offender}`);
        }
      } finally {
        await context.close();
      }
    });
  } finally {
    await browser?.close();
  }

  const ordered = routes.flatMap((route) =>
    VIEWPORTS.flatMap((viewport) =>
      THEMES.flatMap(
        (theme) => files.get(`${route}\0${viewport.name}\0${theme}`) ?? [],
      ),
    ),
  );
  console.log(ordered.join("\n"));
  console.error(
    `[sandbox] ${ordered.length} screenshots in ${((Date.now() - startedAt) / 1000).toFixed(1)} s`,
  );
  if (problems.length > 0) {
    console.error(`\nProblems:\n${problems.map((p) => `- ${p}`).join("\n")}`);
    process.exit(1);
  }
};

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(2);
});
