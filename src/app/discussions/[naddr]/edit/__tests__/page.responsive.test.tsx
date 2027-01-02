import fs from "node:fs";
import path from "node:path";

const editPageSource = fs.readFileSync(
  path.join(process.cwd(), "src/app/discussions/[naddr]/edit/page.tsx"),
  "utf8"
);
const globalStyles = fs.readFileSync(
  path.join(process.cwd(), "src/app/globals.css"),
  "utf8"
);
const layoutSource = fs.readFileSync(
  path.join(process.cwd(), "src/components/layouts/SidebarLayout.tsx"),
  "utf8"
);

describe("DiscussionEditPage responsive layout contract", () => {
  it("uses a responsive action layout instead of a fixed horizontal row", () => {
    expect(editPageSource).toContain("flex flex-col gap-3 sm:flex-row sm:flex-wrap");
    expect(editPageSource).toContain("join w-full");
  });

  it("reserves space for the mobile bottom navigation instead of a fixed ruby control", () => {
    expect(globalStyles).not.toContain("#main-content");
    expect(globalStyles).not.toMatch(/position:\s*fixed/);
    expect(layoutSource).toContain(
      "pb-[calc(7rem+env(safe-area-inset-bottom))]",
    );
    expect(layoutSource).toContain("lg:pb-0");
  });
});
