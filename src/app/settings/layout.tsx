import { createNoIndexMetadata } from "@/lib/site/site-metadata";

export const metadata = createNoIndexMetadata("設定 - 風ぐるま");

export default function SettingsLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <>{children}</>;
}
