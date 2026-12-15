import "./globals.css";
import type { Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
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

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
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
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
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
