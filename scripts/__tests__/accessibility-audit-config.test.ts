import {
  A11Y_NOT_FOUND_ROUTE,
  buildAccessibilityAuditPlan,
  DEFAULT_A11Y_ROUTES,
} from "../accessibility-audit-config";

const REQUIRED_ROUTES = [
  "/",
  "/beginners-guide",
  "/site-guide",
  "/locations",
  "/license",
  "/login",
  "/discussions",
  "/discussions/manage",
  "/discussions/create",
  "/signup",
  "/settings",
  A11Y_NOT_FOUND_ROUTE,
] as const;

describe("accessibility audit routes", () => {
  it.each(REQUIRED_ROUTES)("includes %s", (route) => {
    expect(DEFAULT_A11Y_ROUTES).toContain(route);
  });

  it("uses a missing path for the 404 screen", () => {
    expect(A11Y_NOT_FOUND_ROUTE).toBe("/__missing__");
  });

  it("keeps every required route distinct", () => {
    expect(new Set(DEFAULT_A11Y_ROUTES).size).toBe(DEFAULT_A11Y_ROUTES.length);
  });

  it("leaves the not-found screen to the interactive audit", () => {
    const plan = buildAccessibilityAuditPlan({});
    expect(
      plan.urls.some((url) => url.endsWith(A11Y_NOT_FOUND_ROUTE)),
    ).toBe(false);
  });
});
