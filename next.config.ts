import type { NextConfig } from "next";
import WebpackLicensePlugin from "webpack-license-plugin";
import { resolveAppConfigEnvironment } from "./src/lib/config/app-config-environment";
import { SERVER_EXTERNAL_PACKAGES } from "./src/lib/license/external-server-packages";

const appConfigEnvironment = resolveAppConfigEnvironment(process.env);

const nextConfig: NextConfig = {
  env: {
    APP_CONFIG_ENV: appConfigEnvironment,
  },
  // pdfkitはビルド時に同梱するとICCプロファイルの解決に失敗する。実行時に
  // node_modulesから読む。一覧はexternal-server-packages.tsと共有する。
  serverExternalPackages: [...SERVER_EXTERNAL_PACKAGES],
  async headers() {
    return [
      {
        source: "/generated/location-images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "nlp.netlearning.co.jp",
        pathname: "/api/v1.0/openbadge/v2/Assertion/**/image",
      },
    ],
  },
  webpack: (config, { isServer }) => {
    if (isServer) {
      config.plugins.push(
        new WebpackLicensePlugin({
          outputFilename: "../public/licenses/dependencies.json",
        })
      );
    }
    return config;
  },
};

export default nextConfig;
