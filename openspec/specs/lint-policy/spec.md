# lint-policy Specification

## Purpose

lint が `any` の使用をどのファイルで禁止するかを定める。本番コードの型の緩みは止め、テストコードでは意図的な `any` を許す。

## Requirements

### Requirement: 本番コードの明示的な any は lint エラーにする

テストにもモックにも当たらない TypeScript ファイルで `any` を明示したとき、lint は `@typescript-eslint/no-explicit-any` をエラーとして報告しなければならない（SHALL）。

#### Scenario: 本番コードに any を書く

- **WHEN** `src` 配下のテストでもモックでもない TypeScript ファイルで `any` を明示する
- **THEN** lint は `@typescript-eslint/no-explicit-any` をエラーとして報告する

### Requirement: テストとテスト用モックの any は lint で報告しない

`__tests__` 配下、`*.test.ts`、`*.test.tsx`、`__mocks__` 配下の TypeScript ファイルでは、lint は `@typescript-eslint/no-explicit-any` を報告してはならない（MUST NOT）。

#### Scenario: テストファイルに any を書く

- **WHEN** `__tests__` 配下または `*.test.ts(x)` のファイルで `any` を明示する
- **THEN** lint は `@typescript-eslint/no-explicit-any` を報告しない

#### Scenario: テスト用モックに any を書く

- **WHEN** `__mocks__` 配下の TypeScript ファイルで `any` を明示する
- **THEN** lint は `@typescript-eslint/no-explicit-any` を報告しない

#### Scenario: テスト以外のファイルは対象外にしない

- **WHEN** テストでもモックでもないファイルで `any` を明示する
- **THEN** lint はテスト向けの除外を適用せず、`@typescript-eslint/no-explicit-any` をエラーとして報告する

### Requirement: lintはビルド生成物を検査しない

lintは、`.next`、`out`、`public/generated`、`data/state`の配下を検査対象から除かなければならない（MUST）。ビルドと実行のたびに作り直される生成物を、lintの対象にしない。

#### Scenario: ビルド後にlintを実行する

- **WHEN** `npm run build`のあとに`npm run lint`を実行する
- **THEN** lintは`.next`配下のファイルを報告しない
- **AND** 検査対象は手で書いたファイルだけになる

#### Scenario: 生成物を除いた結果を報告する

- **WHEN** lintがエラーを報告する
- **THEN** 報告されるファイルは`.next`、`out`、`public/generated`、`data/state`のいずれの配下にもない

### Requirement: lintの入口は自動で陳腐化しない

`npm run lint`は、生成物を除いた検査を、リポジトリの依存として導入したESLintで実行しなければならない（MUST）。実行のたびに移行を促す警告を出すコマンドを入口にしない（MUST NOT）。

#### Scenario: lintを実行する

- **WHEN** 作業者が`npm run lint`を実行する
- **THEN** コマンドはESLint CLIを直接呼び、`eslint.config.mjs`の設定で検査する
- **AND** 移行を促す警告を出さない

#### Scenario: 品質ゲートでlintを実行する

- **WHEN** Quality Gateが`npm run lint`を実行する
- **THEN** 検査は`.next`を除いた対象で行われ、生成物による失敗を起こさない

### Requirement: Next.jsの生成する型宣言をlintの対象にしない

Next.jsがアプリのビルドで生成し、`.gitignore`が追跡外にしている`next-env.d.ts`は、lintの検査対象から除外しなければならない（MUST）。手で書き換えず、Next.jsの管理下に置く。

#### Scenario: next-env.d.tsが生成されている

- **WHEN** Next.jsが`next-env.d.ts`を生成し、lintを実行する
- **THEN** lintは同ファイルのtriple-slash参照をエラーとして報告しない
- **AND** 同ファイルは追跡対象に加えない

#### Scenario: 手で書いたファイルのtriple-slash参照

- **WHEN** `next-env.d.ts`以外のファイルがtriple-slash参照を持つ
- **THEN** lintはその参照を報告する
