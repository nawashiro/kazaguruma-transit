# Proposal

## Why

`npm run lint`は`next lint`を呼ぶ。`next lint`はNext.js 16で削除される予定で、実行のたびに移行を促す警告を出す。しかも既定の走査対象は`src`などに限られ、`npx eslint .`で走らせると`.next`配下の生成物まで拾って1723件のエラーになる。`eslint.config.mjs`の`ignores`が`.next`を含まないためで、`.next`を除いた実エラーは2件、いずれも生成物か別件である。lintの入口が実態と合っていない。

## What Changes

- `package.json`の`lint`を`next lint`から`eslint .`へ変える。`next lint`はNext.js 16で消えるため、移行を待たずに切り替える。
- `eslint.config.mjs`の`ignores`に`.next/**`、`out/**`、`public/generated/**`、`data/state/**`を加える。ビルド生成物と実行時の取得物をlintの対象にしない。
- `.next`を除いた2件のエラーのうち、`scripts/__tests__/update-geocode-index.test.ts`の`require("node:stream")`を`import`へ直す。
- `next-env.d.ts`のtriple-slashエラーは、Next.jsが生成し、`.gitignore`が追跡外にしている。`ignores`へ`next-env.d.ts`を加えて検査対象から外す。ファイル自体はNext.jsの管理下に置き、手で書き換えない。
- `.github/workflows/quality-gate.yml`は`npm run lint`を呼ぶだけなので、scripts側の変更で新しい入口に切り替わる。workflowの編集は不要であることを確認する。

**BREAKING** ではない。lintの入口と対象が変わるだけで、利用者向けの動作は変えない。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `lint-policy`: lintの実行入口、`any`の禁止範囲に加えて、検査対象から外す生成物とビルド出力を定める。

## Impact

`package.json`、`eslint.config.mjs`、`scripts/__tests__/update-geocode-index.test.ts`、`.github/workflows/quality-gate.yml`（確認のみ）。

`eslint`、`eslint-config-next`、`@eslint/eslintrc`の依存は変えない。`next lint`を呼ぶものが他にないことを確認する。
