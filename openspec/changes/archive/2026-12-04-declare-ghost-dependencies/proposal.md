# Proposal

## Why

`src/lib/pdf/font-set.ts`は`fontkit`を、`scripts/check-button-contrast.mjs`は`esbuild`を直接importするが、どちらも`package.json`に宣言されていない。`pdfkit`の推移依存と`tsx`の推移依存でたまたま`node_modules`に居るだけで、上流の依存範囲が変わればビルドもスクリプトも壊れる。`fontkit`は`next.config.ts`の`serverExternalPackages`に名指しされ、ビルドで束ねず実行時に読むと宣言しているのに、自らは依存を宣言していない。

さらに、AGPL-3.0のプロジェクトでありながら、`serverExternalPackages`へ逃がした依存がライセンス一覧に載っていない。`webpack-license-plugin`はバンドルに含まれるものしか拾わないため、`pdfkit`、`fontkit`、`better-sqlite3`、`@prisma/client`、`sharp`、`gtfs`、`opening_hours`が一覧から抜けている。

## What Changes

- `fontkit`を`dependencies`へ、`esbuild`を`devDependencies`へ宣言する。宣言する版は、いま解決されている版に合わせる。
- 幽霊依存が再発しないよう、ソースのimportを宣言と突き合わせる検査を加える。`src`、`scripts`のimportのうち、`package.json`にも`node:`組み込みにも`@/`エイリアスにも当たらないものを報告する。
- `src/lib/license/dependencyLicenses.ts`の`EXTERNAL_SERVER_DEPENDENCIES`を、`next.config.ts`の`serverExternalPackages`と`package.json`の宣言から導く。手書きの1件を、7件の実データへ広げる。
- ライセンス一覧に、`serverExternalPackages`の各パッケージが載ることを検査で確かめる。版とライセンス名は、導入済みの`node_modules`から読む。

**BREAKING** ではない。宣言と一覧が実態に追いつくだけで、利用者向けの動作は変えない。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `dependency-maintenance`: 直接importしている依存を宣言すること、およびライセンス一覧が実行時に読み込む依存を含むことを要件に加える。

## Impact

`package.json`、`package-lock.json`、`src/lib/license/dependencyLicenses.ts`、`__tests__/dependency-security.test.ts`、`src/lib/license/__tests__/`配下。

`performance`面の変化はない。`fontkit`と`esbuild`はいまも`node_modules`にあり、宣言が増えるだけである。
