import type { Browser, BrowserContext, Page, Response } from "@playwright/test";
import type { VIEWPORTS } from "../helpers/scroll";
import { type Demo, readDemo } from "./demo";

export const THEMES = ["light", "dark"] as const;

export type Theme = (typeof THEMES)[number];
export type Viewport = (typeof VIEWPORTS)[number];

const HIDE_DEV_TOOLS = "nextjs-portal { display: none !important; }";
const MAX_HEIGHT = 16_000;
const MAX_EXPAND_ROUNDS = 5;

export const readyDemo = async (): Promise<Demo> => {
  const demo = await readDemo();
  if (!demo?.ready) {
    throw new Error("The sandbox is not running. Run `pnpm sandbox start`.");
  }
  return demo;
};

type ContextOptions = {
  // null opens the pages without a login (sign in, the API reference)
  persona: string | null;
  viewport: Viewport;
  theme: Theme;
  recordTo?: string;
};

export const openContext = async (
  browser: Browser,
  demo: Demo,
  { persona, viewport, theme, recordTo }: ContextOptions,
): Promise<BrowserContext> => {
  const cookie = persona === null ? null : demo.personas[persona]?.cookie;
  if (cookie === undefined) {
    throw new Error(
      `Unknown persona "${persona}". Known: ${Object.keys(demo.personas).join(", ")}`,
    );
  }
  const size = { width: viewport.width, height: viewport.height };
  const context = await browser.newContext({
    baseURL: demo.baseUrl,
    viewport: size,
    colorScheme: theme,
    reducedMotion: "reduce",
    recordVideo: recordTo ? { dir: recordTo, size } : undefined,
  });
  if (cookie) await context.addCookies([{ ...cookie, url: demo.baseUrl }]);
  // tsx keeps names with a __name helper that page.evaluate bodies lack
  await context.addInitScript("globalThis.__name = (fn) => fn;");
  await context.addInitScript((value) => {
    localStorage.setItem("theme", value);
  }, theme);
  return context;
};

const isReady = () =>
  Object.keys(document.documentElement).some((key) =>
    key.startsWith("__reactFiber$"),
  ) &&
  !document.querySelector(
    'div[hidden][id^="S:"], template[id^="B:"], template[id^="P:"], .animate-pulse',
  ) &&
  [...document.images].every((image) => image.complete);

const nextFrames = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );

// Waits for animations that end, such as the admin pages' fade-in
// (src/app/admin/template.tsx), so screenshots and axe see the final colours.
// Endless ones (a spinner) are skipped, and so are scroll-driven ones (the
// API reference has them), which end only when the page scrolls.
const animationsDone = () =>
  Promise.all(
    document
      .getAnimations()
      .filter(
        (a) =>
          a.timeline instanceof DocumentTimeline &&
          a.effect?.getComputedTiming().endTime !== Infinity,
      )
      .map((a) => a.finished.catch(() => undefined)),
  ).then(() => undefined);

// The API reference is Scalar, not a Next.js page: it never hydrates, and
// it's ready once its scripts have fetched the OpenAPI document.
const isNextPage = () => "__next_f" in window;

const imagesLoaded = () =>
  [...document.images].every((image) => image.complete);

export const settle = async (page: Page): Promise<void> => {
  if (await page.evaluate(isNextPage)) {
    await page.waitForFunction(isReady);
  } else {
    await page.waitForLoadState("networkidle");
    await page.waitForFunction(imagesLoaded);
  }
  await page.evaluate(() => document.fonts.ready);
  // An animation starts after hydration, so give it a frame to register.
  await nextFrames(page);
  await page.evaluate(animationsDone);
};

export const visit = async (
  page: Page,
  route: string,
): Promise<Response | null> => {
  const response = await page.goto(route);
  await page.addStyleTag({ content: HIDE_DEV_TOOLS });
  await settle(page);
  return response;
};

// Pages in one context share localStorage, so writing the theme there would
// switch the other open pages too. A dispatched event reaches only this page.
export const setTheme = async (page: Page, theme: Theme): Promise<void> => {
  await page.evaluate((value) => {
    window.dispatchEvent(
      new StorageEvent("storage", { key: "theme", newValue: value }),
    );
  }, theme);
  await page.waitForFunction(
    (value) => document.documentElement.classList.contains(value),
    theme,
    { timeout: 2_000 },
  );
  await nextFrames(page);
};

const hiddenScrollHeight = (page: Page) =>
  page.evaluate(() => {
    let extra = 0;
    for (const el of document.querySelectorAll("body *")) {
      const { overflowY } = getComputedStyle(el);
      if (overflowY !== "auto" && overflowY !== "scroll") continue;
      extra = Math.max(extra, el.scrollHeight - el.clientHeight);
    }
    return extra;
  });

export const expandToContent = async (
  page: Page,
): Promise<{ width: number; height: number }> => {
  const original = page.viewportSize();
  if (!original) throw new Error("The page has no viewport.");
  let previous = Number.POSITIVE_INFINITY;
  for (let round = 0; round < MAX_EXPAND_ROUNDS; round++) {
    const extra = await hiddenScrollHeight(page);
    if (extra <= 1 || extra >= previous) break;
    previous = extra;
    const current = page.viewportSize() ?? original;
    await page.setViewportSize({
      width: current.width,
      height: Math.min(current.height + extra, MAX_HEIGHT),
    });
    await nextFrames(page);
  }
  return original;
};
