import puppeteer, { type Browser, type Page } from "puppeteer";
import axe from "axe-core";

import {
  A11Y_NOT_FOUND_ROUTE,
  DEFAULT_A11Y_ROUTES,
} from "./accessibility-audit-config";

const BASE_URL = (
  process.env.ACCESSIBILITY_BASE_URL ?? "http://127.0.0.1:3000"
).replace(/\/$/, "");
const BROWSER_URL = process.env.ACCESSIBILITY_BROWSER_URL;
const AXE_TAGS = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22a",
  "wcag22aa",
] as const;

type AxeViolation = {
  id: string;
  impact: string | null;
  help: string;
  nodes: Array<{ target: string[]; failureSummary?: string }>;
};

type AxeResults = { violations: AxeViolation[] };

type AxeWindow = {
  axe: {
    run: (
      context: Document,
      options: { runOnly: { type: "tag"; values: readonly string[] } },
    ) => Promise<AxeResults>;
  };
};

type FocusState = {
  name: string;
  inDrawer: boolean;
  covered: boolean;
};

type ContrastSpec = {
  label: string;
  route: string;
  theme: "cupcake" | "dark";
  selector: string;
  kind: "text" | "border";
  threshold: number;
  minimumFontSize?: number;
  pseudo?: string;
};

const failures: string[] = [];

function record(ok: boolean, message: string): void {
  if (ok) {
    console.log(`✓ ${message}`);
    return;
  }

  failures.push(message);
  console.error(`✗ ${message}`);
}

async function goTo(page: Page, route: string) {
  return page.goto(`${BASE_URL}${route}`, {
    waitUntil: "networkidle2",
    timeout: 90_000,
  });
}

async function setTheme(page: Page, theme: "cupcake" | "dark"): Promise<void> {
  await page.evaluate((value) => {
    document.documentElement.dataset.theme = value;
  }, theme);
  await new Promise((resolve) => setTimeout(resolve, 100));
}

async function runAxe(page: Page, label: string): Promise<void> {
  await page.evaluate(axe.source);
  const results = await page.evaluate(async (tags) => {
    const globalWithAxe = window as unknown as AxeWindow;
    return globalWithAxe.axe.run(document, {
      runOnly: { type: "tag", values: tags },
    });
  }, AXE_TAGS);

  for (const violation of results.violations) {
    const firstNode = violation.nodes[0];
    const target = firstNode?.target.join(" ") ?? "unknown target";
    const summary = (firstNode?.failureSummary ?? "").replace(/\n/g, " | ");
    record(
      false,
      `${label}: axe ${violation.id} (${violation.impact ?? "unknown"}) ${violation.help} [${violation.nodes.length}] ${target} ${summary.slice(0, 240)}`,
    );
  }
}

async function readFocusState(page: Page): Promise<FocusState> {
  return page.evaluate(() => {
    const element = document.activeElement as HTMLElement | null;
    const drawer = document.querySelector(".drawer-side");
    const rect = element?.getBoundingClientRect();
    const x = rect ? Math.min(Math.max(rect.left + rect.width / 2, 0), innerWidth - 1) : 0;
    const y = rect ? Math.min(Math.max(rect.top + rect.height / 2, 0), innerHeight - 1) : 0;
    const top = rect ? document.elementFromPoint(x, y) : null;
    const inDrawer = Boolean(
      element && drawer && (drawer === element || drawer.contains(element)),
    );
    const covered = Boolean(
      element &&
        top &&
        top !== element &&
        !element.contains(top) &&
        !top.contains(element),
    );

    return {
      name: (element?.getAttribute("aria-label") ?? element?.innerText ?? "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 48),
      inDrawer,
      covered,
    };
  });
}

async function auditDrawer(page: Page): Promise<void> {
  await page.setViewport({ width: 390, height: 900 });
  await goTo(page, "/");
  await setTheme(page, "cupcake");

  const hasMenuButton = await page.$(".drawer-button");
  if (hasMenuButton === null) {
    record(false, "drawer: menu button is missing");
    return;
  }

  await page.focus(".drawer-button");
  await page.keyboard.press("Enter");
  await new Promise((resolve) => setTimeout(resolve, 300));

  const opened = await page.evaluate(() => ({
    checked: (document.getElementById("drawer") as HTMLInputElement | null)?.checked ?? null,
    expanded: document.querySelector(".drawer-button")?.getAttribute("aria-expanded"),
    controls: document.querySelector(".drawer-button")?.getAttribute("aria-controls"),
  }));

  record(opened.checked === true, "drawer: opens from the menu button");
  record(opened.expanded === "true", "drawer: aria-expanded is true");
  record(
    opened.controls === "site-navigation",
    "drawer: aria-controls points to the navigation",
  );

  const initialFocus = await readFocusState(page);
  record(initialFocus.inDrawer, `drawer: focus moves into the drawer (${initialFocus.name})`);
  record(!initialFocus.covered, "drawer: initial focus is not covered");

  for (let index = 0; index < 5; index += 1) {
    await page.keyboard.press("Tab");
    await new Promise((resolve) => setTimeout(resolve, 80));
    const focus = await readFocusState(page);
    record(focus.inDrawer, `drawer: tab ${index + 1} stays in the drawer (${focus.name})`);
    record(!focus.covered, `drawer: tab ${index + 1} focus is not covered`);
  }

  await runAxe(page, "drawer-open");

  await page.keyboard.press("Escape");
  await new Promise((resolve) => setTimeout(resolve, 250));
  const closed = await page.evaluate(() => ({
    checked: (document.getElementById("drawer") as HTMLInputElement | null)?.checked ?? null,
    expanded: document.querySelector(".drawer-button")?.getAttribute("aria-expanded"),
    focusOnButton: document.activeElement === document.querySelector(".drawer-button"),
    contentInert: document
      .querySelector(".drawer-content")
      ?.hasAttribute("inert") ?? false,
  }));

  record(closed.checked === false, "drawer: Escape closes the drawer");
  record(closed.expanded === "false", "drawer: aria-expanded returns to false");
  record(closed.focusOnButton, "drawer: focus returns to the menu button");
  record(!closed.contentInert, "drawer: content is not inert after closing");

  await page.setViewport({ width: 1280, height: 900 });
  await goTo(page, "/");
  const desktop = await page.evaluate(() => ({
    contentInert: document
      .querySelector(".drawer-content")
      ?.hasAttribute("inert") ?? false,
    navVisible: getComputedStyle(
      document.querySelector(".drawer-side") as HTMLElement,
    ).visibility,
  }));
  record(!desktop.contentInert, "drawer: desktop content is not inert");
  record(desktop.navVisible === "visible", "drawer: desktop sidebar is visible");
}

async function auditSignupErrors(page: Page): Promise<void> {
  await page.setViewport({ width: 390, height: 900 });
  await goTo(page, "/signup");
  await page.click('form button[type="submit"]');
  await new Promise((resolve) => setTimeout(resolve, 200));

  const state = await page.evaluate(() => {
    const text = (element: Element | null) =>
      (element?.textContent ?? "").replace(/\s+/g, " ").trim();
    const summary = document.querySelector('[role="alert"]');
    const summaryId = summary?.id ?? null;
    const inputs = [...document.querySelectorAll("input")].filter(
      (input) =>
        input.type !== "hidden" &&
        input.id !== "drawer" &&
        input.id !== "theme-toggle",
    );
    const fields = inputs.map((input) => {
      const describedBy = input.getAttribute("aria-describedby");
      const description = describedBy
        ? document.getElementById(describedBy.split(" ")[0])
        : null;
      return {
        id: input.id,
        type: input.type,
        invalid: input.getAttribute("aria-invalid"),
        describedBy,
        description: text(description),
      };
    });

    return {
      summary: text(summary),
      summaryId,
      focusOnSummary: document.activeElement === summary,
      fields,
    };
  });

  record(state.summary.includes("パスキー名"), "signup: name error is shown");
  record(state.summary.includes("利用規約"), "signup: terms error is shown");
  record(state.summary.includes("プライバシー"), "signup: privacy error is shown");
  record(state.focusOnSummary, "signup: focus moves to the error summary");

  for (const field of state.fields) {
    record(
      field.invalid === "true",
      `signup: ${field.type} ${field.id} has aria-invalid`,
    );
    record(
      field.describedBy !== null && field.describedBy !== state.summaryId,
      `signup: ${field.type} ${field.id} has its own description`,
    );
    record(
      field.description.length > 0,
      `signup: ${field.type} ${field.id} describes its own error`,
    );
  }

  await runAxe(page, "signup-errors");
}

async function auditTitles(page: Page): Promise<void> {
  await page.setViewport({ width: 1280, height: 900 });

  for (const [route, expected] of [
    ["/settings", "設定"],
    ["/license", "ライセンス"],
  ] as const) {
    await goTo(page, route);
    const title = await page.title();
    record(title.includes(expected), `title: ${route} includes "${expected}" (${title})`);
  }

  const response = await goTo(page, A11Y_NOT_FOUND_ROUTE);
  record(response?.status() === 404, "404: response status is 404");

  const info = await page.evaluate(() => {
    const text = (element: Element | null) =>
      (element?.textContent ?? "").replace(/\s+/g, " ").trim();
    return {
      titles: [...document.querySelectorAll("title")].map((title) => text(title)),
      title: document.title,
      h1: [...document.querySelectorAll("h1")].map((heading) => text(heading)),
      homeLinks: [...document.querySelectorAll("a")].filter(
        (link) => link.getAttribute("href") === "/",
      ).length,
      hasDefaultEnglishMessage: document.body.innerText.includes(
        "This page could not be found.",
      ),
    };
  });

  record(info.titles.length === 1, `404: exactly one title (${info.titles.length})`);
  record(/404|見つかり/.test(info.title), `404: title describes not found (${info.title})`);
  record(
    info.h1.some((heading) => /ページ|見つかり|404/.test(heading)),
    "404: Japanese H1 is present",
  );
  record(!info.hasDefaultEnglishMessage, "404: default English message is gone");
  record(info.homeLinks > 0, "404: home link is present");
  await runAxe(page, "404");
}

type ContrastMeasurement = {
  ratio: number;
  fontSize: number;
  color: string;
  background: string;
  threshold: number;
};

async function measureContrast(
  page: Page,
  spec: ContrastSpec,
): Promise<ContrastMeasurement | null> {
  return page.evaluate((input) => {
    const element = document.querySelector(input.selector);
    if (element === null) return null;

    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (context === null) return null;

    const toRgba = (color: string, background: string): [number, number, number] => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = background;
      context.fillRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const data = context.getImageData(0, 0, 1, 1).data;
      return [data[0], data[1], data[2]];
    };

    const isOpaque = (color: string): boolean => {
      const overBlack = toRgba(color, "rgb(0, 0, 0)");
      const overWhite = toRgba(color, "rgb(255, 255, 255)");
      return overBlack.every((value, index) => value === overWhite[index]);
    };

    const backgroundOf = (start: Element): string => {
      const layers: string[] = [];
      let current: Element | null = start;
      while (current !== null) {
        const background = getComputedStyle(current).backgroundColor;
        if (background !== "rgba(0, 0, 0, 0)" && background !== "transparent") {
          layers.push(background);
          if (isOpaque(background)) break;
        }
        current = current.parentElement;
      }

      let result = "rgb(255, 255, 255)";
      for (const layer of layers.reverse()) {
        const rgb = toRgba(layer, result);
        result = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
      }
      return result;
    };

    const luminance = ([red, green, blue]: [number, number, number]): number => {
      const channels = [red, green, blue].map((value) => {
        const normalized = value / 255;
        return normalized <= 0.03928
          ? normalized / 12.92
          : ((normalized + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    };

    const ratio = (first: string, second: string): number => {
      const firstLuminance = luminance(toRgba(first, second));
      const secondLuminance = luminance(toRgba(second, "rgb(255, 255, 255)"));
      const lighter = Math.max(firstLuminance, secondLuminance);
      const darker = Math.min(firstLuminance, secondLuminance);
      return (lighter + 0.05) / (darker + 0.05);
    };

    const style = getComputedStyle(element, input.pseudo);

    if (input.kind === "border") {
      const border = style.borderTopColor;
      const inner = backgroundOf(element);
      return {
        ratio: ratio(border, inner),
        fontSize: Number.parseFloat(style.fontSize),
        color: border,
        background: inner,
        threshold: input.threshold,
      };
    }

    const background = backgroundOf(element);
    const foreground = style.color;
    return {
      ratio: ratio(foreground, background),
      fontSize: Number.parseFloat(style.fontSize),
      color: foreground,
      background,
      threshold: input.threshold,
    };
  }, spec);
}

async function auditContrast(page: Page): Promise<void> {
  const specs: ContrastSpec[] = [
    {
      label: "inactive tab text",
      route: "/discussions",
      theme: "cupcake",
      selector:
        'nav[aria-label="会話管理"] [role="tab"][aria-selected="false"]',
      kind: "text",
      threshold: 4.5,
    },
    {
      label: "inactive tab text (dark)",
      route: "/discussions",
      theme: "dark",
      selector:
        'nav[aria-label="会話管理"] [role="tab"][aria-selected="false"]',
      kind: "text",
      threshold: 4.5,
    },
    {
      label: "form label text",
      route: "/discussions/create",
      theme: "cupcake",
      selector: ".label-text",
      kind: "text",
      threshold: 4.5,
      minimumFontSize: 16,
    },
    {
      label: "form label text (dark)",
      route: "/discussions/create",
      theme: "dark",
      selector: ".label-text",
      kind: "text",
      threshold: 4.5,
      minimumFontSize: 16,
    },
    {
      label: "placeholder text",
      route: "/",
      theme: "cupcake",
      selector: 'input[type="text"][placeholder]',
      pseudo: "::placeholder",
      kind: "text",
      threshold: 4.5,
    },
    {
      label: "text input border",
      route: "/",
      theme: "cupcake",
      selector: 'input[type="text"].input',
      kind: "border",
      threshold: 3,
    },
    {
      label: "checkbox border",
      route: "/signup",
      theme: "cupcake",
      selector: 'input[type="checkbox"][id*="terms"]',
      kind: "border",
      threshold: 3,
    },
    {
      label: "checkbox border (dark)",
      route: "/signup",
      theme: "dark",
      selector: 'input[type="checkbox"][id*="terms"]',
      kind: "border",
      threshold: 3,
    },
  ];

  await page.setViewport({ width: 390, height: 900 });
  for (const spec of specs) {
    await goTo(page, spec.route);
    await setTheme(page, spec.theme);
    const measurement = await measureContrast(page, spec);
    if (measurement === null) {
      record(false, `contrast: ${spec.label} selector missing`);
      continue;
    }

    record(
      measurement.ratio >= spec.threshold,
      `contrast: ${spec.label} ${measurement.ratio.toFixed(2)}:1 (need ${spec.threshold})`,
    );
    if (spec.minimumFontSize !== undefined) {
      record(
        measurement.fontSize >= spec.minimumFontSize,
        `contrast: ${spec.label} font-size ${measurement.fontSize}px (need ${spec.minimumFontSize}px)`,
      );
    }
  }
}

async function waitForLoadingToFinish(page: Page): Promise<void> {
  await page
    .waitForFunction(
      () => !document.body.innerText.includes("読み込み中"),
      { timeout: 5000 },
    )
    .catch(() => undefined);
}

async function auditStatic(page: Page): Promise<void> {
  await page.setViewport({ width: 1280, height: 900 });
  for (const route of DEFAULT_A11Y_ROUTES) {
    const response = await goTo(page, route);
    await waitForLoadingToFinish(page);
    if (route === A11Y_NOT_FOUND_ROUTE) {
      record(response?.status() === 404, `audit: ${route} returns 404`);
    } else {
      record(
        response !== null && response.status() < 400,
        `audit: ${route} returns a successful response`,
      );
    }
    await runAxe(page, route);
  }
}

async function main(): Promise<void> {
  let browser: Browser | null = null;
  let connected = false;

  try {
    if (BROWSER_URL) {
      browser = await puppeteer.connect({ browserURL: BROWSER_URL });
      connected = true;
    } else {
      browser = await puppeteer.launch({ args: ["--no-sandbox"] });
    }

    const page = await browser.newPage();
    await page.setCacheEnabled(false);
    await page.evaluateOnNewDocument(
      "globalThis.__name = (value) => value;",
    );
    try {
      await auditDrawer(page);
      await auditSignupErrors(page);
      await auditTitles(page);
      await auditContrast(page);
      await auditStatic(page);
    } finally {
      await page.close();
    }
  } finally {
    if (browser !== null) {
      if (connected) {
        await browser.disconnect();
      } else {
        await browser.close();
      }
    }
  }

  if (failures.length > 0) {
    console.error(`\n${failures.length} accessibility audit failure(s).`);
    process.exitCode = 1;
    return;
  }

  console.log("\nAccessibility interactive audit passed.");
}

void main().catch((error: unknown) => {
  console.error("Accessibility interactive audit failed:", error);
  process.exitCode = 1;
});
