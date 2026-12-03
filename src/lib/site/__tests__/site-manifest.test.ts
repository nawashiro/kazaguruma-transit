import fs from "node:fs";
import path from "node:path";
import { SITE_DESCRIPTION } from "../site-description";

interface Manifest {
  name: string;
  short_name: string;
  description: string;
}

function readManifest(): Manifest {
  const manifestPath = path.resolve(process.cwd(), "public/manifest.json");
  return JSON.parse(fs.readFileSync(manifestPath, "utf8")) as Manifest;
}

describe("PWA manifest", () => {
  it("descriptionを説明文の正本へそろえる", () => {
    expect(readManifest().description).toBe(SITE_DESCRIPTION);
  });

  it("nameとshort_nameを変えない", () => {
    const manifest = readManifest();

    expect(manifest.name).toBe("風ぐるま乗換案内【非公式】");
    expect(manifest.short_name).toBe("風ぐるま乗換");
  });
});
