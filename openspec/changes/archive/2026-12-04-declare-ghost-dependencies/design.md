# Design

## Context

`src/lib/pdf/font-set.ts`は`fontkit`を、`scripts/check-button-contrast.mjs`は`esbuild`を直接importする。どちらも`package.json`にない。`fontkit`は`pdfkit`の推移依存、`esbuild`は`tsx`の推移依存として`node_modules`に居る。

`next.config.ts`の`serverExternalPackages`は`@prisma/adapter-better-sqlite3`、`opening_hours`、`pdfkit`、`fontkit`を名指しする。ビルドで束ねず、実行時に`node_modules`から読む宣言である。

ライセンス一覧は`webpack-license-plugin`の出力を土台にし、`src/lib/license/dependencyLicenses.ts`の`EXTERNAL_SERVER_DEPENDENCIES`で手書きの1件（`opening_hours`）を足している。ビルド済みの`.next/server/public/licenses/dependencies.json`は72件で、`pdfkit`、`fontkit`、`better-sqlite3`、`@prisma/client`、`@prisma/adapter-better-sqlite3`、`sharp`、`gtfs`、`opening_hours`を含まない。

## Goals / Non-Goals

**Goals:**

- `fontkit`と`esbuild`を宣言し、推移依存への暗黙の依存をなくす。
- 未宣言のimportを検査で見つける。
- ライセンス一覧を、`serverExternalPackages`と`package.json`の宣言から組み立てる。

**Non-Goals:**

- 依存の版の更新。宣言は現行の解決値に合わせる。
- `sandpack`、`shiki`、`better-sqlite3`の重複の解消（別の変更）。
- ライセンス本文の全文表示。版とライセンス名だけを扱う。
- `executable`な`output: "standalone"`への移行。

## Decisions

### `fontkit`は`dependencies`、`esbuild`は`devDependencies`

`fontkit`はPDF生成の実行時に読む。`next.config.ts`で束ねない指定もあり、本番の`node_modules`に要る。`esbuild`は`check-button-contrast.mjs`だけが使い、`npm run build`と配布物には要らない。版は現行の解決値（`fontkit` 3.0.0、`esbuild` 0.25.8）に合わせ、範囲は`^`で持つ。

### 未宣言importの検査は正規表現で拾う

`src`と`scripts`の`.ts`、`.tsx`、`.mjs`を走査し、`import ... from "x"`、`require("x")`、`import("x")`の指定子を集める。`node:`組み込み、`@/`エイリアス、相対パスを除いた残りを、`package.json`の`dependencies`と`devDependencies`と突き合わせる。足りないものがあれば失敗する。

代替案として`knip`や`eslint-plugin-import`の`no-extraneous-dependencies`を導入する手がある。`eslint-plugin-import`は`eslint-config-next`の系譜にあり設定だけで済むが、ルールの対象は`import`文に限られ、`require`と動的`import`を別途扱う必要がある。今回は既存の`__tests__`に素朴な走査を1本足すほうが差分が小さい。

### `serverExternalPackages`の各パッケージも宣言の対象にする

`serverExternalPackages`は「実行時に`node_modules`から読む」宣言である。そこに宣言のないパッケージを書けると、`fontkit`と同じ状態を作れてしまう。`next.config.ts`から配列を読み、`package.json`の宣言と突き合わせる検査を同じテストに入れる。

### ライセンス一覧は`serverExternalPackages`から導く

`EXTERNAL_SERVER_DEPENDENCIES`の手書きをやめ、`serverExternalPackages`の各パッケージについて、`node_modules`の`package.json`から`version`、`license`、`author`、`repository`、`homepage`を読む。`webpack-license-plugin`の出力と重複する場合は、既存の`mergeDependencyLicenses`が束ねた側を優先する。

`serverExternalPackages`は`next.config.ts`のTypeScriptにある。実行時に`next.config.ts`を読むのは重いので、`next.config.ts`から配列をimportするのではなく、同じ配列を1つのモジュール（例: `src/lib/license/external-server-packages.ts`）へ移し、`next.config.ts`とライセンスの読み出しの両方がそれを参照する。設定の二重管理を避ける。

代替案として`webpack-license-plugin`の設定で`additionalModules`を渡す手もあるが、`serverExternalPackages`と二重になり、片方の更新漏れが起きる。1つの配列を共有する。

## Risks / Trade-offs

- [`node_modules`の`package.json`を実行時に読むため、配布物に`node_modules`が要る] → 本番は`Dockerfile.prod`が`npm prune --production`のあとも`node_modules`を残し、`serverExternalPackages`も同じ前提で動いている。`standalone`出力には移していない。
- [ライセンス名が`package.json`にないパッケージがある] → 既存の`normalizeLicense`が`UNKNOWN`にする。一覧から消さず、不明として残す。
- [`fontkit`の宣言で`pdfkit`の推移依存と版がずれる] → 同じ`node_modules`の解決値に合わせる。`npm ls fontkit`が二重にならないことを確かめる。
- [未宣言importの走査が`.mjs`の`node --test`だけのスクリプトを拾い損ねる] → `scripts`配下の`.mjs`も走査対象にする。`import { build } from "esbuild"`はこれで拾える。

## Migration Plan

1. 検査を先に書き、`fontkit`と`esbuild`でREDになることを確かめる。
2. `package.json`へ2件を宣言し、`npm install`でlockを更新する。
3. `serverExternalPackages`を共有モジュールへ移し、`next.config.ts`とライセンスの読み出しを繋ぐ。
4. ライセンス一覧の検査を追加し、`npm run build`の出力で7件が載ることを確かめる。
5. ロールバックは`package.json`、`package-lock.json`、`next.config.ts`、`dependencyLicenses.ts`の復元で足りる。
