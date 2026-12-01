import type { Page } from "@playwright/test";

/**
 * The visual rules every customer page follows, measured on what the browser
 * renders: one page title larger than any card title, one card title size,
 * capped input widths and line lengths, no table boxed in by two borders and no
 * filled destructive button outside a confirmation dialog.
 */
export function measureVisualRules(page: Page) {
  return page.evaluate(() => {
    const size = (el: Element) =>
      Number.parseFloat(getComputedStyle(el).fontSize);
    const main = document.querySelector("main");
    if (!main) throw new Error("no main element");

    const cardTitles = [...main.querySelectorAll("h2, h3")]
      .filter((el) => !el.closest("form"))
      .map(size);
    const inputs = [
      ...main.querySelectorAll(
        'input:not([type="checkbox"]):not([type="file"]):not([type="hidden"])',
      ),
    ].map((el) => el.getBoundingClientRect().width);
    const lineLengths = [...main.querySelectorAll("p")].map((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const lines = new Set(
        [...range.getClientRects()].map((rect) => Math.round(rect.top)),
      ).size;
      return (el.textContent ?? "").trim().length / Math.max(lines, 1);
    });

    const isBoxed = (el: Element) => {
      const style = getComputedStyle(el);
      return (["Top", "Right", "Bottom", "Left"] as const).every(
        (side) =>
          style.getPropertyValue(`border-${side.toLowerCase()}-style`) !==
            "none" &&
          Number.parseFloat(
            style.getPropertyValue(`border-${side.toLowerCase()}-width`),
          ) > 0,
      );
    };
    const boxes = (table: Element) => {
      let count = 0;
      for (
        let el: Element | null = table;
        el && el !== main;
        el = el.parentElement
      ) {
        if (isBoxed(el)) count += 1;
      }
      return count;
    };

    const probe = document.createElement("div");
    probe.style.backgroundColor = "var(--color-destructive-surface)";
    main.append(probe);
    const destructiveFill = getComputedStyle(probe).backgroundColor;
    probe.remove();

    return {
      pageTitles: [...main.querySelectorAll("h1")].map(size),
      largestCardTitle: Math.max(0, ...cardTitles),
      cardTitleSizes: [...new Set(cardTitles.filter((value) => value >= 18))],
      widestInput: Math.max(0, ...inputs),
      longestLine: Math.max(0, ...lineLengths),
      tablesInsideTwoBorders: [...main.querySelectorAll("table")].filter(
        (table) => boxes(table) >= 2,
      ).length,
      filledDestructive: [...main.querySelectorAll("button, a")].filter(
        (el) => getComputedStyle(el).backgroundColor === destructiveFill,
      ).length,
    };
  });
}

export async function findUnnamedControls(page: Page) {
  return page.evaluate(() => {
    const issues: string[] = [];
    const selector =
      'a[href], button, input:not([type="hidden"]), select, textarea, [role="switch"], [role="combobox"]';

    const accessibleName = (el: Element): string => {
      const ariaLabel = el.getAttribute("aria-label")?.trim();
      if (ariaLabel) return ariaLabel;

      const labelledBy = el.getAttribute("aria-labelledby")?.trim();
      if (labelledBy) {
        const text = labelledBy
          .split(/\s+/)
          .map((id) => document.getElementById(id)?.textContent?.trim() ?? "")
          .join(" ")
          .trim();
        if (text) return text;
      }

      if (el.id) {
        const label = document.querySelector(
          `label[for="${CSS.escape(el.id)}"]`,
        );
        const labelText = label?.textContent?.trim();
        if (labelText) return labelText;
      }

      const closestLabel = el.closest("label");
      if (closestLabel?.textContent?.trim()) {
        return closestLabel.textContent.trim();
      }

      const text = el.textContent?.trim();
      if (text) return text;

      const img = el.querySelector("img[alt]");
      if (img?.getAttribute("alt")?.trim()) {
        return img.getAttribute("alt")?.trim() ?? "";
      }

      const placeholder = el.getAttribute("placeholder")?.trim();
      if (placeholder) return placeholder;

      const title = el.getAttribute("title")?.trim();
      if (title) return title;

      return "";
    };

    for (const el of document.querySelectorAll(selector)) {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      if (el.closest('[aria-hidden="true"]')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;

      const name = accessibleName(el);
      if (!name) {
        issues.push(
          `${el.tagName} (${el.getAttribute("role") ?? el.getAttribute("type") ?? "default"}) class="${String(el.className).slice(0, 50)}"`,
        );
      }
    }

    return issues;
  });
}
