# Proposal

## Why

`package.json`の直接依存のうち7件と、設定・モックの6ファイルがどこからも参照されていない。参照のない依存はインストール時間と供給網の監査対象を増やし、死んだ設定はlintエラーを1件出し続け、存在しないモジュールを指すmockは次に読む者を迷わせる。憲章のKISSは「使わないコード、設定、画面を破壊的に除去する」と定めている。

## What Changes

直接依存から、参照のない7件を取り除く。

- `luxon`と`@types/luxon`を削除する。型パッケージが`dependencies`に入っている状態も解消する。
- `isomorphic-fetch`を削除する。Node.js 22のfetchを使う。
- `iron-session`を削除する。認証は`nosskey-sdk`と`@rx-nostr/crypto`で行う。
- `react-to-print`を削除する。PDFは`/api/pdf/generate`で作る。
- `@types/nodemailer`を削除する。`nodemailer`は宣言されていない。
- `jest-localstorage-mock`を削除する。`jest.setup.js`が自前のlocalStorageを持つ。

使われない設定とテスト補助を削除する。

- `tailwind.config.js`を削除する。Tailwind CSS v4はこのファイルを読まず、テーマは`src/app/globals.css`の`@plugin "daisyui"`と`@theme`が持つ。同ファイルの`require("daisyui")`が`npx eslint`のエラー1件の発生源になっている。
- `__mocks__/iron-session/next.ts`、`__mocks__/uncrypto/index.js`、`__mocks__/sqlite3.js`、`__mocks__/sqlite-manager.js`、`src/__mocks__/react-to-print.ts`を削除する。いずれも参照も使用もない。
- `jest.config.js`から、`iron-session`と`uncrypto`の変換対象、および存在しない`src/lib/auth/session`を指す`moduleNameMapper`を削除する。
- 削除した依存が戻らないよう、`__tests__/dependency-security.test.ts`に宣言の不在を検査する項目を追加する。

**BREAKING** ではない。利用者に見える動作、API、PDF、地図、テーマは変えない。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `dependency-maintenance`: 宣言した直接依存が参照を持つこと、および参照のない設定とテスト補助を残さないことを要件に加える。

## Impact

`package.json`、`package-lock.json`、`jest.config.js`、`__tests__/dependency-security.test.ts`、`src/components/features/__tests__/RoutePdfExport.test.tsx`、削除する6ファイルと`tailwind.config.js`。

`Dockerfile.prod`の`npm prune --production`で落ちる開発依存だけが減るため、本番イメージの実行内容は変わらない。`lucide`、`daisyui`、`tsx`、`webpack-license-plugin`、Prisma、`gtfs`は、参照があるか起動に要るため残す。sandpackとshikiの間接依存、`better-sqlite3`の重複、Prisma CLIの本番同梱は、今回の範囲外とする。
