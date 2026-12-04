# Tasks

## 1. 再宣言を防ぐ検査

- [x] 1.1 `__tests__/dependency-security.test.ts`に、削除する7件（`luxon`、`@types/luxon`、`isomorphic-fetch`、`iron-session`、`react-to-print`、`@types/nodemailer`、`jest-localstorage-mock`）が`dependencies`と`devDependencies`のどちらにもないことを確かめる項目を足し、`npm run test:unit -- __tests__/dependency-security.test.ts`が失敗することを確かめる
- [x] 1.2 `__tests__/test-config-contract.test.ts`を新設し、`tailwind.config.{js,ts,mjs,cjs}`の不在、`jest.config.js`の`moduleNameMapper`の対応先の実在、`__mocks__`配下の各モックに参照元があることを確かめる項目を書き、`npm run test:unit -- __tests__/test-config-contract.test.ts`が失敗することを確かめる

## 2. 直接依存の削除

- [x] 2.1 `npm uninstall luxon @types/luxon isomorphic-fetch iron-session react-to-print @types/nodemailer jest-localstorage-mock`を実行し、`package.json`から7件が消え、`npm ci`が成功することを確かめる
- [x] 2.2 `npm ls luxon isomorphic-fetch iron-session react-to-print @types/nodemailer jest-localstorage-mock`が空または`UNMET`も出さないことを確かめ、連鎖で落ちたパッケージ数と`node_modules`の減少量を記録する
- [x] 2.3 `npm run test:unit -- __tests__/dependency-security.test.ts`が成功することを確かめる

## 3. 設定とテスト補助の削除

- [x] 3.1 `__mocks__/iron-session/next.ts`、`__mocks__/uncrypto/index.js`、`__mocks__/sqlite3.js`、`__mocks__/sqlite-manager.js`、`src/__mocks__/react-to-print.ts`を削除し、`grep -rn "iron-session\|uncrypto\|sqlite3\|sqlite-manager\|react-to-print" src __tests__ scripts jest.setup.js jest.setup.api.js`が空になることを確かめる
- [x] 3.2 `src/components/features/__tests__/RoutePdfExport.test.tsx`から`jest.mock("react-to-print", ...)`の行を削除し、`npm run test:unit -- src/components/features/__tests__/RoutePdfExport.test.tsx`が成功することを確かめる
- [x] 3.3 `jest.config.js`のESM変換対象から`"iron-session"`と`"uncrypto"`を、`moduleNameMapper`から`"^src/lib/auth/session$"`の項目を削除し、`__mocks__/lib/auth/`という存在しない参照が消えたことを確かめる
- [x] 3.4 `tailwind.config.js`を削除し、`npx eslint tailwind.config.js`が対象不在で終わること、`npx eslint src __tests__ scripts *.js *.ts *.mjs`のエラーが3件から2件に減ることを確かめる
- [x] 3.5 `npm run test:unit -- __tests__/test-config-contract.test.ts`が成功することを確かめる

## 4. 全体の検証

- [x] 4.1 `npm run build`が成功し、`npm run build`の出力に`tailwind.config.js`を読む警告が出ないことを確かめる
- [x] 4.2 `npm run test:unit`と`npm run test:server`が成功することを確かめる
- [x] 4.3 `npx tsc --noEmit --incremental false`が成功することを確かめる
- [x] 4.4 ビルド後のCSSに`cupcake`と`dark`のテーマが残り、`animate-pulse`が効いていることを`public/`または`.next/static/`の生成物で確かめる
- [x] 4.5 `npm audit --omit=dev`と`npm audit`がどちらも0件のままであることを確かめる
- [x] 4.6 削除した7件と5モックの削除を、依存削除と設定削除の2コミットに分けて記録する

## Workflow follow-up

- 変更のレビュー要件を満たしたあと、変更をアーカイブする。
- アーカイブ後に`openspec/specs/dependency-maintenance/spec.md`へ要件が入ったことを確かめる。
