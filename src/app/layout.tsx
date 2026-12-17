import "./globals.css";
import type { Viewport } from "next";
import { Geist_Mono, Noto_Sans_JP } from "next/font/google";
import SidebarLayout from "@/components/layouts/SidebarLayout";
import GoogleAnalytics from "@/components/layouts/GoogleAnalytics";
import StructuredData from "@/components/layouts/StructuredData";
import CustomHead from "@/components/layouts/CustomHead";
import { AuthProvider } from "@/lib/auth/auth-context";
import {
  loadKoFiContent,
  loadKoFiUsername,
} from "@/lib/config/ko-fi-funding";
import { appConfig } from "@/lib/config/app-config";
import { createSiteMetadata } from "@/lib/site/site-metadata";
import { rubyPreferenceBootstrapScript } from "@/lib/preferences/ruby-preference";

const notoSans = Noto_Sans_JP({
  variable: "--font-noto-sans-jp",
  weight: "variable",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = createSiteMetadata(appConfig.appUrl);

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const koFiUsername = loadKoFiUsername();
  const koFiContent = loadKoFiContent();

  return (
    <html lang="ja">
      <head>
        <StructuredData />
        <CustomHead />
      </head>
      <body className={`${notoSans.variable} ${geistMono.variable}`}>
        <script
          dangerouslySetInnerHTML={{ __html: rubyPreferenceBootstrapScript() }}
        />
        <GoogleAnalytics />
        <AuthProvider>
          <SidebarLayout
            koFiUsername={koFiUsername}
            koFiContent={koFiContent}
          >
            {children}
          </SidebarLayout>
        </AuthProvider>
      </body>
    </html>
  );
}
