import { expect, type Page } from "@playwright/test";

export const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 375, height: 667 },
];

export async function findSidewaysOverflow(page: Page) {
  return page.evaluate(() => {
    const offenders: string[] = [];
    const describeElement = (el: Element) =>
      `${el.tagName}.${String(el.className).slice(0, 80)}`;
    const root = document.documentElement;
    if (root.scrollWidth > window.innerWidth) {
      offenders.push(`page ${root.scrollWidth} > ${window.innerWidth}`);
    }
    const clips = (value: string) => ["hidden", "clip"].includes(value);
    for (const el of document.querySelectorAll("body *")) {
      if (el instanceof SVGElement && el.ownerSVGElement) continue;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.position === "fixed") continue;
      if (
        ["auto", "scroll"].includes(style.overflowX) &&
        el.scrollWidth > el.clientWidth + 1
      ) {
        offenders.push(
          `${describeElement(el)} scrolls ${el.scrollWidth} > ${el.clientWidth}`,
        );
      }
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      if (rect.right > window.innerWidth + 1) {
        offenders.push(
          `${describeElement(el)} right=${Math.round(rect.right)} > ${window.innerWidth}`,
        );
      }
      if (rect.left < -1) {
        offenders.push(
          `${describeElement(el)} left=${Math.round(rect.left)} < 0`,
        );
      }
      for (
        let parent = el.parentElement;
        parent && parent !== document.body;
        parent = parent.parentElement
      ) {
        const parentStyle = getComputedStyle(parent);
        if (!clips(parentStyle.overflowX)) continue;
        const box = parent.getBoundingClientRect();
        const left = box.left + parent.clientLeft;
        const right = left + parent.clientWidth;
        if (rect.right > right + 1 || rect.left < left - 1) {
          offenders.push(
            `${describeElement(el)} [${Math.round(rect.left)}..${Math.round(rect.right)}] clipped by ${describeElement(parent)} [${Math.round(left)}..${Math.round(right)}]`,
          );
        }
        break;
      }
    }
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      range.selectNodeContents(node);
      const rect = range.getBoundingClientRect();
      if (rect.width === 0 || rect.right <= window.innerWidth + 1) continue;
      let clipped = false;
      for (let el = node.parentElement; el; el = el.parentElement) {
        const style = getComputedStyle(el);
        if (style.position === "fixed" || clips(style.overflowX)) {
          clipped = true;
          break;
        }
      }
      if (clipped) continue;
      offenders.push(
        `text "${node.textContent?.trim().slice(0, 40)}" in ${describeElement(node.parentElement ?? document.body)} right=${Math.round(rect.right)} > ${window.innerWidth}`,
      );
    }
    if (offenders.length > 0) {
      const wide = [...document.querySelectorAll("body *")].filter(
        (el) =>
          el.clientWidth > 1 &&
          el.scrollWidth > el.clientWidth + 1 &&
          !clips(getComputedStyle(el).overflowX),
      );
      const innermost = wide.filter(
        (el) => !wide.some((other) => other !== el && el.contains(other)),
      );
      for (const el of innermost.slice(0, 4)) {
        offenders.push(
          `${describeElement(el)} holds ${el.scrollWidth} in ${el.clientWidth}: "${el.textContent?.trim().slice(0, 40)}"`,
        );
      }
    }
    return [...new Set(offenders)].slice(0, 12);
  });
}

export async function expectNoSidewaysScroll(
  page: Page,
  options: {
    path: string;
    label: string;
    heading: string | RegExp;
    waitUntil?: "load" | "commit";
    beforeCheck?: (page: Page) => Promise<void>;
    screenshotsDir?: string;
  },
) {
  for (const viewport of VIEWPORTS) {
    const where = `${options.label} at ${viewport.name}`;
    await page.setViewportSize({
      width: viewport.width,
      height: viewport.height,
    });
    await page.goto(options.path, { waitUntil: options.waitUntil });
    await expect(page, where).toHaveURL(
      new RegExp(`${options.path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`),
    );
    await expect(
      page.getByRole("heading", { level: 1, name: options.heading }),
      where,
    ).toBeVisible();
    await options.beforeCheck?.(page);
    if (options.screenshotsDir) {
      await page.screenshot({
        path: `${options.screenshotsDir}/${options.label}-${viewport.name}.png`,
        fullPage: true,
      });
    }
    expect(await findSidewaysOverflow(page), where).toEqual([]);
  }
}
