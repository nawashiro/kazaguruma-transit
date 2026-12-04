# Design

## Context

`package.json`の`lint`は`next lint`を呼ぶ。`next lint`はNext.js 16で削除される予定で、実行のたびに「`next lint`は非推奨」と警告する。`npx eslint .`を直接走らせると12460件の問題（エラー1723件）を報告し、うち1721件が`.next`配下である。`.next`を除いた実エラーは`next-env.d.ts`のtriple-slash参照と、`scripts/__tests__/update-geocode-index.test.ts`の`require("node:stream")`の2件。

`eslint.config.mjs`の`ignores`は`node_modules`、`dist`、`build`、`coverage`、`*.min.js`だけで、`.next`、`out`、`public/generated`、`data/state`を含まない。`next lint`は自前で`.next`を除くため、この穴は表面化していない。

`next-env.d.ts`は`.gitignore`の47行目で追跡外、Next.jsがビルドのたびに生成する。中身は`/// <reference types="next" />`などのtriple-slash参照で、生成物をlintの対象にすると必ずエラーになる。

## Goals / Non-Goals

**Goals:**

- `npm run lint`をESLint CLIの直接実行へ移す。
- ビルド生成物と実行時の取得物をlintの対象から外す。
- 生成物以外の実エラーを0件にする。

**Non-Goals:**

- `eslint`、`eslint-config-next`、`@eslint/eslintrc`の更新。
- 警告（14件）の解消。`no-unused-vars`、`no-img-element`、`exhaustive-deps`は別の判断を含む。
- `any`の禁止範囲の変更。`lint-policy`の既存2要件はそのまま保つ。
- 品質ゲートの起動条件の変更。

## Decisions

### `next lint`ではなく`eslint .`を入口にする

`next lint`はNext.js 16で消える。残すと移行期限まで警告が出続け、消えた日に`npm run lint`が壊れる。`eslint .`は導入済みの`eslint`を直接呼び、`eslint.config.mjs`の設定だけを見る。

代替案として`npx @next/codemod@canary next-lint-to-eslint-cli .`の自動移行も提示されているが、書き換えるのは`package.json`の1行と`ignores`の数項目で、codemodを持ち込むほどの差分ではない。手で直す。

### `ignores`に足すのは4つ

`.next/**`、`out/**`、`public/generated/**`、`data/state/**`。`.next`と`out`はNext.jsの出力、`public/generated`は`prebuild`が作る画像とフォント、`data/state`は起動時に取得するOSM由来の生成物。いずれも手で書かない。

`data/state`は`.gitignore`の対象で、開発機にだけ存在する。CIでは作られないが、手元で`npm run lint`を叩いたときに拾わないよう入れておく。

### `next-env.d.ts`はignoresで外す

triple-slashのエラーは、Next.jsが生成するファイルをlintが読むことで起きる。手で直すと次のビルドで戻る。`ignores`へ`next-env.d.ts`を加え、検査対象から外す。

代替案として`@typescript-eslint/triple-slash-reference`を`off`にする手もあるが、それでは手で書いたファイルのtriple-slash参照まで見逃す。ファイル単位で外すほうが範囲が狭い。

### `update-geocode-index.test.ts`の`require`は`import`へ直す

`require("node:stream")`は型を付けるために`as typeof import("node:stream")`を併用しており、`import`へ直せる。テストの動作は変わらない。

## Risks / Trade-offs

- [`.next`を無視したことで、生成された型に依存するエラーを見逃す] → `.next`はビルドのたびに作り直され、`npx tsc --noEmit`が別途`next-env.d.ts`の参照を含めて型を検査する。lintで重ねて見る必要はない。
- [`next lint`が暗黙に適用していたルールが`eslint .`で抜ける] → 設定は`eslint.config.mjs`の1か所で、`next lint`も同じファイルを読む。`compat.extends("next/core-web-vitals", "next/typescript")`はそのまま効く。
- [CIの`npm run lint`が新しい入口で失敗する] → 移行後に`npm run lint`と`npx eslint .`の両方を手元で実行し、エラー0件を確かめてからコミットする。

## Migration Plan

1. `eslint.config.mjs`の`ignores`を広げ、`npx eslint .`のエラーが2件に減ることを確かめる。
2. `scripts/__tests__/update-geocode-index.test.ts`の`require`を`import`へ直し、1件減らす。
3. `next-env.d.ts`を`ignores`へ加え、0件にする。
4. `package.json`の`lint`を`eslint .`へ変え、`npm run lint`が0件で終わることを確かめる。
5. ロールバックは`package.json`と`eslint.config.mjs`の復元で足りる。
