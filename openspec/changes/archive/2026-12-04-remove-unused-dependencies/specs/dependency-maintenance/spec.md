# Spec Delta

## ADDED Requirements

### Requirement: 削除した依存を再び宣言しない

`package.json`は、参照がないことを確認して削除した依存を、再び`dependencies`または`devDependencies`に宣言してはならない（MUST NOT）。検査は削除したパッケージ名の一覧を持ち、両方の区分を見る。

#### Scenario: 削除した依存を戻す

- **WHEN** `luxon`、`@types/luxon`、`isomorphic-fetch`、`iron-session`、`react-to-print`、`@types/nodemailer`、`jest-localstorage-mock`のいずれかを宣言する
- **THEN** 依存の検査は失敗する
- **AND** 戻したパッケージ名を報告する

#### Scenario: 削除した依存を戻さない

- **WHEN** 上記7件のいずれも宣言されていない
- **THEN** 依存の検査は成功する

### Requirement: 型パッケージを本番依存に置かない

`package.json`は、`@types/`で始まるパッケージを`dependencies`に宣言してはならない（MUST NOT）。型だけを提供するパッケージは`devDependencies`に置く。

#### Scenario: 型パッケージを本番依存に置く

- **WHEN** `@types/`で始まるパッケージを`dependencies`に宣言する
- **THEN** 依存の検査は失敗する
- **AND** そのパッケージ名を報告する

#### Scenario: 型パッケージを開発依存に置く

- **WHEN** `@types/`で始まるパッケージが`devDependencies`だけにある
- **THEN** 依存の検査は成功する

### Requirement: Tailwindの設定はCSSだけに置く

Tailwind CSS v4のテーマとプラグインは`src/app/globals.css`で定義しなければならない（MUST）。ビルドが読まない`tailwind.config.*`をリポジトリに置いてはならない（MUST NOT）。

#### Scenario: 設定ファイルを置く

- **WHEN** `tailwind.config.js`、`tailwind.config.ts`、`tailwind.config.mjs`、`tailwind.config.cjs`のいずれかがリポジトリにある
- **THEN** 設定の検査は失敗する

#### Scenario: 設定ファイルを置かない

- **WHEN** `tailwind.config.*`がなく、`src/app/globals.css`が`@import "tailwindcss"`と`@plugin "daisyui"`を持つ
- **THEN** 設定の検査は成功する

### Requirement: jestの対応表とモックは実在する実装に対応する

`jest.config.js`の`moduleNameMapper`の対応先は、リポジトリに実在するファイルでなければならない（MUST）。`__mocks__`配下のモックは、いずれかのテスト、`jest.setup.js`、または`moduleNameMapper`から参照されなければならない（MUST）。

#### Scenario: 存在しないファイルを指す

- **WHEN** `moduleNameMapper`の対応先がリポジトリに存在しない
- **THEN** 設定の検査は失敗する
- **AND** その対応先を報告する

#### Scenario: 使われないモックを残す

- **WHEN** `__mocks__`配下のモックを、どのテストも`jest.setup.js`も`moduleNameMapper`も参照していない
- **THEN** 設定の検査は失敗する
- **AND** そのモックを報告する

#### Scenario: 対応先がすべて実在する

- **WHEN** 対応先がすべて存在し、`__mocks__`の各モックに参照元がある
- **THEN** 設定の検査は成功する
