# Tasks

## 1. 生成物をlintの対象から外す

- [x] 1.1 `eslint.config.mjs`の`ignores`へ`.next/**`、`out/**`、`public/generated/**`、`data/state/**`を加え、`npx eslint .`のエラーが1723件から2件に減ることを確かめる
- [x] 1.2 `npx eslint . -f json`の出力を集計し、残る2件が`next-env.d.ts`と`scripts/__tests__/update-geocode-index.test.ts`だけであることを確かめる

## 2. 生成物以外のエラーを消す

- [x] 2.1 `scripts/__tests__/update-geocode-index.test.ts`の`require("node:stream")`を`import { Readable } from "node:stream"`へ直し、`npx eslint scripts/__tests__/update-geocode-index.test.ts`がエラー0件になることを確かめる
- [x] 2.2 `npm run test:unit -- scripts/__tests__/update-geocode-index.test.ts`が成功することを確かめる
- [x] 2.3 `eslint.config.mjs`の`ignores`へ`next-env.d.ts`を加え、`npx eslint .`のエラーが0件になることを確かめる

## 3. lintの入口を移す

- [x] 3.1 `package.json`の`lint`を`next lint`から`eslint .`へ変え、`npm run lint`がエラー0件・移行警告なしで終わることを確かめる
- [x] 3.2 `grep -rn "next lint" package.json .github ci scripts`が空になることを確かめる
- [x] 3.3 `npm run lint`の警告数を記録し、移行前の14件から増えていないことを確かめる

## 4. 全体の検証

- [x] 4.1 `npm run build`が成功し、そのあとの`npm run lint`が`.next`を拾わずに0件で終わることを確かめる
- [x] 4.2 `npx tsc --noEmit --incremental false`が成功することを確かめる
- [x] 4.3 `npm run test:unit`が成功することを確かめる
- [x] 4.4 `.github/workflows/quality-gate.yml`が`npm run lint`を呼ぶままで、新しい入口に追随することを確かめ、workflowの編集が不要であることを記録する

## Workflow follow-up

- 変更のレビュー要件を満たしたあと、変更をアーカイブする。
- アーカイブ後に`openspec/specs/lint-policy/spec.md`へ3要件が入ったことを確かめる。
