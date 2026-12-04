# Design

## Context

`package.json`は直接依存を30件、開発依存を23件持つ。このうち7件は、`src`、`scripts`、`__tests__`、ビルド設定、jest設定のどこからも読み込まれていない。`__mocks__`の5ファイルと`tailwind.config.js`も同様に参照がない。`npx eslint`は`tailwind.config.js`の`require("daisyui")`を`@typescript-eslint/no-require-imports`でエラーにする。

`npm run lint`は`next lint`を呼ぶ。`next lint`は`.next`を除いた既定の対象を走査するが、`tailwind.config.js`はその対象に入る。つまり現状でもこのエラーは存在し、品質ゲートが`npm run lint`を使っている限り検出されていない。

削除の判断は、リポジトリ内の全`.ts`、`.tsx`、`.js`、`.mjs`、`.css`、`.json`（`.next`、`node_modules`、`archive`、`docs`、`openspec`を除く）に対する文字列走査で行った。`openSpec/specs/`と`docs/`の記述は、コードの参照を示さないため判定に使っていない。

## Goals / Non-Goals

**Goals:**

- 参照のない7件の直接依存を、原因の記録とともに削除する。
- 死んだ設定・モック・対応表を削除し、`npx eslint`のエラーを1件減らす。
- 削除した依存が戻ったときに検査が失敗する状態を作る。
- テーマ定義の所在を`src/app/globals.css`に一本化する。

**Non-Goals:**

- 依存のバージョン更新、`npm audit`の警告対応。
- `lucide`、`daisyui`、`tsx`、`webpack-license-plugin`の扱いの見直し。
- sandpackとshikiの間接依存、`better-sqlite3`の重複、Prisma CLIの本番同梱。
- `esbuild`と`fontkit`の幽霊依存の宣言（別の変更とする）。
- ライセンス一覧に載らない`serverExternalPackages`の補完（別の変更とする）。

## Decisions

### 削除の判定は「ソースからの参照」で行う

`package.json`の宣言だけでなく、実際の`import`、`require`、`import()`、`@plugin`、`npm`スクリプトからの参照を確認した。`docs`と`openspec`の記述は履歴であり、コードが使っている根拠にならない。

代替案として`knip`や`depcheck`の導入も考えたが、判定は一度きりで、以後は削除済み依存の再宣言を検査で防げば足りる。ツールを増やすと、そのツール自体が新しい依存になる。

### `luxon`は日時処理の置き換えではなく削除にする

`luxon`と`@types/luxon`は、リポジトリ全体で文字列としても出現しない。`demo`コミットで入ったまま残っている。日時処理は`Date`と`Intl.DateTimeFormat`で足りており、置き換え先を作る必要がない。

### `isomorphic-fetch`はNode 22のfetchに委ねる

`.nvmrc`は`22`、`package.json`の`engines.node`は`22.x`。`fetch`、`Headers`、`Request`、`Response`は標準で入っている。`isomorphic-fetch`を削除すると`node-fetch`、`whatwg-fetch`など連鎖の5パッケージも落ちる。

### `iron-session`はモックと変換対象の両方を消す

`src`に`ironSession`、`getIronSession`、`sealData`、`unsealData`の呼び出しはない。認証は`src/lib/auth/passkey-session.ts`が`nosskey-sdk`と`@rx-nostr/crypto`で行う。`__mocks__/iron-session/next.ts`と、`jest.config.js`のESM変換対象`"iron-session"`を同時に削除する。片方だけ残すと、変換対象の一覧が実体のないモジュールを指したままになる。

`jest.config.js`のESM変換対象には、`"next-auth"`も残っている。`next-auth`は`node_modules`に実体がない。ただし変換対象の一覧は、その時点で解決できるモジュールにだけ作用し、実体のない項目があってもテストは動く。`next-auth`の削除は、同じ一覧から`iron-session`と`uncrypto`を消すついでに判断できるが、実体がないという理由だけでは消さない。`noskkey-sdk`が将来`next-auth`を要求したときに、この行が意味を持つ可能性がある。`next-auth`はこの変更の範囲外とし、別の機会に扱う。

### `react-to-print`はモックごと消す

PDFは`RoutePdfExport.tsx`が`/api/pdf/generate`へPOSTして受け取る。`useReactToPrint`はどこにもない。テストの`jest.mock("react-to-print", ...)`と`src/__mocks__/react-to-print.ts`は、存在しない利用を守っているだけになる。両方を削除する。

### `@types/nodemailer`は実装がないので消す

`nodemailer`は`dependencies`にも`devDependencies`にもない。`メール認証が動作する`コミットで入った型だけが残っている。メール送信の実装は現存しない。

### `jest-localstorage-mock`は自前の実装と重複する

`jest.setup.js`が`global.localStorage`を`getItem`、`setItem`、`removeItem`、`clear`付きで定義している。`jest-localstorage-mock`は`jest.setup.js`からも`jest.config.js`からも読み込まれていない。

### `tailwind.config.js`は削除し、テーマはCSSに残す

Tailwind CSS v4の設定は`postcss.config.mjs`の`@tailwindcss/postcss`と、`src/app/globals.css`の`@import "tailwindcss"`、`@plugin "daisyui"`、`@theme`が持つ。`tailwind.config.js`を読む指定（`@config`）はどこにもない。中身の`slideUp`キーフレームは`animate-slideUp`、`animate-slideUp`の利用がなく、テーマ定義の`light`/`dark`は`globals.css`の`cupcake --default, dark`と食い違っている。

`tailwind.config.js`の削除で、`npx eslint`のエラーは`tailwind.config.js`の1件が消える。`next-env.d.ts`のtriple-slashと`scripts/__tests__/update-geocode-index.test.ts`の`require`は別件として残る。

代替案として`tailwind.config.js`を`tailwind.config.mjs`にして`import`へ書き換える手もあるが、ビルドが読まない設定を生かす理由がない。憲章のKISSに従い、削除する。

### `__mocks__/sqlite3.js`と`__mocks__/sqlite-manager.js`は削除する

`better-sqlite3`へ移行済みで、`sqlite3`も`sqlite-manager`も`package.json`にない。`jest.config.js`の`moduleNameMapper`も`jest.setup.js`もこれらを指していない。`__mocks__/uncrypto/index.js`も同様に、`uncrypto`が`iron-session`の依存としてだけ存在していたため、`iron-session`の削除で参照元がなくなる。

`__mocks__/lib/api/rate-limit-middleware.ts`は`jest.config.js`の`moduleNameMapper`から参照されているので残す。

### 再宣言の検査は`__tests__/dependency-security.test.ts`に足す

既存の`describe("dependency security")`に、削除した7件の不在と、`@types/`の`dependencies`不在を確かめる項目を加える。新しいテストファイルを作らずに済み、依存の宣言を見る検査が1か所に集まる。

`tailwind.config.*`の不在、`moduleNameMapper`の対応先の実在、`__mocks__`の参照元は、`__tests__/test-config-contract.test.ts`を新設して確かめる。`dependency-security.test.ts`は脆弱性と宣言を扱い、設定の実在は別の関心であるため分ける。

## Risks / Trade-offs

- [削除した依存を、external-docsや外部ツールが前提にしている] → リポジトリ内の参照走査で確認済み。`docs`と`openspec`を除いた全ソースが対象。`Dockerfile`も`package*.json`しか読まない。
- [`tailwind.config.js`の削除で、ビルドにだけ効いていたユーティリティが消える] → `animate-slideUp`の利用がないことを確認済み。`globals.css`のテーマ定義と食い違っており、現に効いていない。ビルド後のCSSを目視で確認する。
- [`iron-session`の変換対象を消したことで、`uncrypto`をESM変換できずに落ちるテストが出る] → `uncrypto`の変換対象も同時に消す。残すのは`iron-session`だけを消す場合の話で、両方消せば整合する。
- [依存の削除で`package-lock.json`が大きく動く] → `npm uninstall`で1件ずつ消し、`npm ci`で解決を確かめる。lockの差分は削除した依存とその連鎖に限られる。
- [検査を追加したことで、将来の正当な依存追加が失敗する] → 検査は削除した7件の名前だけを見る。新しい依存の追加は妨げない。

## Migration Plan

1. `npm uninstall`で7件を削除し、`npm ci`で導入を確かめる。
2. 設定・モック・対応表を削除する。
3. 検査を追加し、REDを確認してから実装へ進む。
4. `npm test`と`npm run build`を通す。
5. 問題があれば`git revert`で1コミットに戻せるよう、依存削除と設定削除を分けてコミットする。

本番への反映は、`Dockerfile.prod`の`npm prune --production`で落ちていた開発依存が減るだけで、実行内容は変わらない。ロールバックは`package.json`と`package-lock.json`の復元で足りる。
