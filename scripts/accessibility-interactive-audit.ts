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

type ContrastSpec = {
  label: string;
  route: string;
  theme: "kazaguruma-light" | "kazaguruma-dark";
  selector: string;
  kind: "text" | "border" | "outer-border";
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

async function setTheme(
  page: Page,
  theme: "kazaguruma-light" | "kazaguruma-dark",
): Promise<void> {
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

async function auditNavigation(page: Page): Promise<void> {
  await page.setViewport({ width: 390, height: 900 });
  await goTo(page, "/");
  await setTheme(page, "kazaguruma-light");

  const mobile = await page.evaluate(() => {
    const text = (element: Element | null) => {
      const clone = element?.cloneNode(true) as Element | undefined;
      clone?.querySelectorAll("rt").forEach((rt) => rt.remove());
      return (clone?.textContent ?? "").replace(/\s+/g, " ").trim();
    };
    const navs = [...document.querySelectorAll("nav")].filter(
      (nav) => nav.getAttribute("aria-label") === "メインメニュー",
    );
    const navigation = navs[0] ?? null;
    const links = navigation ? [...navigation.querySelectorAll("a")] : [];
    const style = navigation ? getComputedStyle(navigation) : null;
    const rect = navigation?.getBoundingClientRect();
    const shellBody = document.querySelector('[data-testid="shell-body"]');
    const header = document.querySelector("header");
    const guide = header?.querySelector('a[href="/site-guide"]') ?? null;
    const actions = document.querySelector('[data-testid="header-actions"]');
    const guideRect = guide?.getBoundingClientRect();
    const actionsRect = actions?.getBoundingClientRect();
    const guideStyle = guide ? getComputedStyle(guide) : null;
    const actionsStyle = actions ? getComputedStyle(actions) : null;
    const themeLabel = document.querySelector('label[for="theme-toggle"]');
    const firstIcon = links[0]?.querySelector("svg");
    const firstIconRect = firstIcon?.getBoundingClientRect();
    const selected = links.find(
      (link) => link.getAttribute("aria-current") === "page",
    );
    const selectedRect = selected?.getBoundingClientRect();
    return {
      navCount: navs.length,
      labels: links.map(text),
      hrefs: links.map((link) => link.getAttribute("href")),
      current: links.map((link) => link.getAttribute("aria-current")),
      position: style?.position ?? null,
      bottomGap: rect ? innerHeight - rect.bottom : null,
      bodyPaddingBottom: shellBody
        ? Number.parseFloat(getComputedStyle(shellBody).paddingBottom)
        : null,
      navIconTopGap:
        rect !== undefined && firstIconRect !== undefined
          ? firstIconRect.top - rect.top
          : null,
      selectedBackgroundFillsNav:
        rect !== undefined && selectedRect !== undefined
          ? selectedRect.top <= rect.top + 1 &&
            selectedRect.bottom >= rect.bottom - 1
          : false,
      selectedBackground:
        selected !== undefined
          ? getComputedStyle(selected).backgroundColor
          : null,
      drawerCount: document.querySelectorAll(
        "#drawer, .drawer-side, .drawer-content, .drawer-overlay",
      ).length,
      menuButtonCount: [...document.querySelectorAll("button")].filter(
        (button) => /メニュー/.test(text(button)),
      ).length,
      guideHref: guide?.getAttribute("href") ?? null,
      guideLabel: text(guide),
      guideCurrent: guide?.getAttribute("aria-current") ?? null,
      guideAtLeft:
        guideRect !== undefined &&
        actionsRect !== undefined &&
        guideRect.left < actionsRect.left,
      headerLinkCount: header?.querySelectorAll("a").length ?? 0,
      headerTitleCount: header?.querySelectorAll("h1, h2").length ?? 0,
      guideUnderlined: guideStyle
        ? guideStyle.textDecorationLine.includes("underline")
        : false,
      guideFontWeight: guideStyle
        ? Number.parseInt(guideStyle.fontWeight, 10)
        : null,
      actionsColumnGap: actionsStyle
        ? Number.parseFloat(actionsStyle.columnGap)
        : null,
      themeLabelText: text(themeLabel),
      themeIconCount: themeLabel?.querySelectorAll("svg").length ?? 0,
      rubyCount: document.querySelectorAll("#ruby-toggle").length,
      themeCount: document.querySelectorAll("#theme-toggle").length,
      overflow: document.documentElement.scrollWidth > innerWidth,
    };
  });

  record(
    mobile.navCount === 1,
    "navigation: exactly one primary navigation landmark",
  );
  record(
    mobile.labels.join(",") === "検索,場所,はじめて",
    `navigation: three primary links (${mobile.labels.join(",")})`,
  );
  record(
    mobile.hrefs.join(",") === "/,/locations,/beginners-guide",
    "navigation: primary links have stable destinations",
  );
  record(
    mobile.current[0] === "page" &&
      mobile.current[1] === null &&
      mobile.current[2] === null,
    "navigation: current path is exposed with aria-current",
  );
  record(
    mobile.position === "fixed",
    "navigation: mobile navigation is fixed at the bottom",
  );
  record(
    mobile.bottomGap !== null && mobile.bottomGap <= 1,
    `navigation: mobile navigation sits at the viewport bottom (${mobile.bottomGap})`,
  );
  record(
    mobile.bodyPaddingBottom !== null && mobile.bodyPaddingBottom >= 104,
    `navigation: shell reserves space for the bottom navigation (${mobile.bodyPaddingBottom})`,
  );
  record(
    mobile.navIconTopGap !== null && mobile.navIconTopGap >= 16,
    `navigation: mobile bottom navigation leaves top padding (${mobile.navIconTopGap})`,
  );
  record(
    mobile.selectedBackgroundFillsNav &&
      mobile.selectedBackground !== "rgba(0, 0, 0, 0)",
    `navigation: selected mobile navigation item fills the navigation height (${mobile.selectedBackground})`,
  );
  record(mobile.drawerCount === 0, "navigation: drawer markup is gone");
  record(mobile.menuButtonCount === 0, "navigation: menu button is gone");
  record(
    mobile.guideHref === "/site-guide",
    "navigation: header guide link is present",
  );
  record(
    mobile.guideLabel === "サイト案内",
    "navigation: header guide link has a descriptive label",
  );
  record(
    mobile.guideAtLeft,
    "navigation: header guide link sits at the left edge",
  );
  record(
    mobile.guideUnderlined && mobile.guideFontWeight === 400,
    "navigation: header guide link is styled as a normal-weight underlined link",
  );
  record(
    mobile.headerLinkCount === 1,
    "navigation: header has only the site guide link",
  );
  record(
    mobile.headerTitleCount === 0,
    "navigation: header has no site title or brand heading",
  );
  record(
    mobile.guideCurrent === null,
    "navigation: guide link is not current on the home page",
  );
  record(
    mobile.rubyCount === 1 && mobile.themeCount === 1,
    "navigation: header display controls are present once",
  );
  record(
    mobile.actionsColumnGap !== null && mobile.actionsColumnGap >= 12,
    "navigation: header display controls are spaced apart",
  );
  record(
    mobile.themeLabelText === "テーマ" && mobile.themeIconCount === 0,
    "navigation: theme toggle has a visible text label without ambiguous icons",
  );
  record(
    !mobile.overflow,
    "navigation: mobile layout does not overflow horizontally",
  );

  await page.setViewport({ width: 1280, height: 900 });
  await goTo(page, "/");
  await setTheme(page, "kazaguruma-light");
  const desktop = await page.evaluate(() => {
    const navigation = document.querySelector(
      'nav[aria-label="メインメニュー"]',
    );
    const main = document.querySelector("#main-content");
    if (!(navigation instanceof HTMLElement) || !(main instanceof HTMLElement)) {
      return null;
    }
    const navRect = navigation.getBoundingClientRect();
    const mainRect = main.getBoundingClientRect();
    const header = document.querySelector("header");
    const headerRect = header?.getBoundingClientRect();
    const shellBody = document.querySelector('[data-testid="shell-body"]');
    const shellBodyRect = shellBody?.getBoundingClientRect();
    const navigationLinks = document.querySelector(
      '[data-testid="navigation-links"]',
    );
    return {
      position: getComputedStyle(navigation).position,
      navVisible: navRect.width > 0 && navRect.height > 0,
      sideBySide: navRect.right <= mainRect.left + 1,
      navBelowHeader:
        headerRect !== undefined && navRect.top >= headerRect.bottom - 1,
      fillsSideColumn:
        shellBodyRect !== undefined &&
        navRect.height >= shellBodyRect.height - 1,
      linksPosition: navigationLinks
        ? getComputedStyle(navigationLinks).position
        : null,
      overflow: document.documentElement.scrollWidth > innerWidth,
    };
  });
  record(
    desktop !== null && desktop.position === "sticky",
    "navigation: desktop navigation is the sticky side column",
  );
  record(
    desktop !== null && desktop.navVisible,
    "navigation: desktop navigation is visible",
  );
  record(
    desktop !== null && desktop.sideBySide,
    "navigation: desktop navigation sits beside main content",
  );
  record(
    desktop !== null && desktop.navBelowHeader,
    "navigation: desktop navigation starts below the header",
  );
  record(
    desktop !== null && desktop.fillsSideColumn,
    "navigation: desktop navigation fills the side column",
  );
  record(
    desktop !== null && desktop.linksPosition === "sticky",
    "navigation: desktop navigation links stay sticky",
  );
  record(
    desktop !== null && !desktop.overflow,
    "navigation: desktop layout does not overflow horizontally",
  );

  await goTo(page, "/site-guide");
  const guideCurrent = await page.evaluate(
    () =>
      document
        .querySelector('header a[href="/site-guide"]')
        ?.getAttribute("aria-current") ?? null,
  );
  record(
    guideCurrent === "page",
    "navigation: header guide link is current on /site-guide",
  );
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
        input.id !== "theme-toggle" &&
        input.id !== "ruby-toggle",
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

    if (input.kind === "outer-border") {
      const borderWidth = Number.parseFloat(style.borderTopWidth);
      const outer =
        element.parentElement === null
          ? "rgb(255, 255, 255)"
          : backgroundOf(element.parentElement);
      const hasVisibleBorder =
        borderWidth > 0 &&
        style.borderTopStyle !== "none" &&
        style.borderTopStyle !== "hidden";
      const indicator = hasVisibleBorder
        ? style.borderTopColor
        : backgroundOf(element);
      return {
        ratio: ratio(indicator, outer),
        fontSize: Number.parseFloat(style.fontSize),
        color: indicator,
        background: outer,
        threshold: input.threshold,
      };
    }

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
      theme: "kazaguruma-light",
      selector:
        'nav[aria-label="会話管理"] [role="tab"][aria-selected="false"]',
      kind: "text",
      threshold: 4.5,
    },
    {
      label: "inactive tab text (dark)",
      route: "/discussions",
      theme: "kazaguruma-dark",
      selector:
        'nav[aria-label="会話管理"] [role="tab"][aria-selected="false"]',
      kind: "text",
      threshold: 4.5,
    },
    {
      label: "selected tab state boundary",
      route: "/discussions",
      theme: "kazaguruma-light",
      selector:
        'nav[aria-label="会話管理"] [role="tab"][aria-selected="true"]',
      kind: "outer-border",
      pseudo: "::after",
      threshold: 3,
    },
    {
      label: "selected tab state boundary (dark)",
      route: "/discussions",
      theme: "kazaguruma-dark",
      selector:
        'nav[aria-label="会話管理"] [role="tab"][aria-selected="true"]',
      kind: "outer-border",
      pseudo: "::after",
      threshold: 3,
    },
    {
      label: "form label text",
      route: "/discussions/create",
      theme: "kazaguruma-light",
      selector: ".label-text",
      kind: "text",
      threshold: 4.5,
      minimumFontSize: 16,
    },
    {
      label: "form label text (dark)",
      route: "/discussions/create",
      theme: "kazaguruma-dark",
      selector: ".label-text",
      kind: "text",
      threshold: 4.5,
      minimumFontSize: 16,
    },
    {
      label: "placeholder text",
      route: "/",
      theme: "kazaguruma-light",
      selector: 'input[type="text"][placeholder]',
      pseudo: "::placeholder",
      kind: "text",
      threshold: 4.5,
    },
    {
      label: "text input border",
      route: "/",
      theme: "kazaguruma-light",
      selector: 'input[type="text"].input',
      kind: "border",
      threshold: 3,
    },
    {
      label: "checkbox border",
      route: "/signup",
      theme: "kazaguruma-light",
      selector: 'input[type="checkbox"][id*="terms"]',
      kind: "border",
      threshold: 3,
    },
    {
      label: "checkbox border (dark)",
      route: "/signup",
      theme: "kazaguruma-dark",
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
      await auditNavigation(page);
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
