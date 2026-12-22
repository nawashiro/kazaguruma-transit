import nextJest from "next/jest.js";

const createJestConfig = nextJest({
  dir: "./",
});

// fontkitとpdfkitの依存はESMでだけ配布されているため、変換の対象に含める。
// unifiedとremark-parseの依存もESMでだけ配布されている。
const ESM_DEPENDENCIES = [
  "unified",
  "remark-parse",
  "mdast-util-.*",
  "micromark.*",
  "vfile.*",
  "unist-util-.*",
  "bail",
  "devlop",
  "dequal",
  "extend",
  "is-plain-obj",
  "trough",
  "character-entities",
  "decode-named-character-reference",
  "next-auth",
  "nostr-tools",
  "@noble\\/hashes",
  "@noble\\/curves",
  "@noble\\/ciphers",
  "@scure\\/base",
  "@scure\\/bip39",
  "fontkit",
  "brotli",
  "dfa",
  "restructure",
  "unicode-properties",
  "unicode-trie",
  "linebreak",
  "png-js",
];

const transformIgnorePatterns = `/node_modules/(?!(${ESM_DEPENDENCIES.join("|")})/)`;

const customJestConfig = {
  setupFilesAfterEnv: ["<rootDir>/jest.setup.js"],
  testEnvironment: "jest-environment-jsdom",
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    "^src/lib/api/rate-limit-middleware$":
      "<rootDir>/__mocks__/lib/api/rate-limit-middleware.ts",
  },
  testPathIgnorePatterns: [
    "/node_modules/",
    "/.next/",
    "<rootDir>/scripts/__tests__/skip-link-targets.test.mjs",
  ],
  transformIgnorePatterns: [transformIgnorePatterns],
};

const serverTestFiles = [
  "<rootDir>/src/app/api/__tests__/transit-production.test.ts",
  "<rootDir>/src/app/__tests__/location-pages-*.test.ts",
];

const resolveJestConfig = createJestConfig(customJestConfig);

export default async () => {
  const resolvedConfig = await resolveJestConfig();

  const baseConfig = {
    ...resolvedConfig,
    // Override next/jest's default ignore list so actual NDK codecs can load.
    transformIgnorePatterns: [
      transformIgnorePatterns,
      "^.+\\\\.module\\\\.(css|sass|scss)$",
    ],
  };

  return {
    ...baseConfig,
    reporters: [
      "default",
      "<rootDir>/scripts/jest-failure-reporter.mjs",
    ],
    projects: [
      {
        ...baseConfig,
        displayName: "unit",
        testPathIgnorePatterns: [
          ...baseConfig.testPathIgnorePatterns,
          "src/app/api/__tests__/transit-production",
          "src/app/__tests__/location-pages-404",
          "src/app/__tests__/location-pages-origin-runtime",
          "src/app/__tests__/location-pages-detail-runtime",
        ],
      },
      {
        ...baseConfig,
        displayName: "server",
        testMatch: serverTestFiles,
        testEnvironment: "node",
        maxWorkers: 1,
        globalSetup: "<rootDir>/scripts/global-setup.ts",
        globalTeardown: "<rootDir>/scripts/global-teardown.ts",
      },
    ],
  };
};
