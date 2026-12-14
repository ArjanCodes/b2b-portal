import { mkdir, rename } from "node:fs/promises";
import path from "node:path";
import { chromium, type Page } from "@playwright/test";
import { VIEWPORTS } from "../helpers/scroll";
import { expandToContent, openContext, readyDemo, type Theme } from "./browser";

export { visit } from "./browser";

type FlowOptions = {
  name: string;
  out: string;
  // null: without a login
  persona?: string | null;
  viewport?: (typeof VIEWPORTS)[number]["name"];
  theme?: Theme;
};

type FlowTools = {
  page: Page;
  shot: (label: string) => Promise<string>;
};

export const runFlow = async (
  {
    name,
    out,
    persona = "owner",
    viewport = "desktop",
    theme = "light",
  }: FlowOptions,
  steps: (tools: FlowTools) => Promise<void>,
): Promise<void> => {
  const startedAt = Date.now();
  const size = VIEWPORTS.find((entry) => entry.name === viewport);
  if (!size) throw new Error(`Unknown viewport "${viewport}".`);
  await mkdir(out, { recursive: true });
  const demo = await readyDemo();
  const browser = await chromium.launch();
  const context = await openContext(browser, demo, {
    persona,
    viewport: size,
    theme,
    recordTo: out,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  const files: string[] = [];
  const shot = async (label: string) => {
    const file = path.join(out, `${name}--${label}.png`);
    const original = await expandToContent(page);
    await page.screenshot({ path: file, fullPage: true });
    await page.setViewportSize(original);
    files.push(file);
    return file;
  };

  try {
    await steps({ page, shot });
  } catch (error) {
    await shot("failed").catch(() => undefined);
    throw error;
  } finally {
    await context.close();
    const video = await page.video()?.path();
    if (video) {
      const file = path.join(out, `${name}.webm`);
      await rename(video, file);
      files.push(file);
    }
    await browser.close();
    console.log(files.join("\n"));
    console.error(
      `[sandbox] flow "${name}" took ${((Date.now() - startedAt) / 1000).toFixed(1)} s`,
    );
  }
};
