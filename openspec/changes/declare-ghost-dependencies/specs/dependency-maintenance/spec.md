# Spec Delta

## ADDED Requirements

### Requirement: 直接importする依存を宣言する

ソースが直接importするパッケージは、`package.json`の`dependencies`または`devDependencies`に宣言されなければならない（MUST）。推移依存や`tsx`などの経由で偶然解決できることに依存してはならない（MUST NOT）。ビルドとスクリプトの実行にだけ要るものは`devDependencies`に置く。

#### Scenario: 未宣言のパッケージをimportする

- **WHEN** `src`または`scripts`のソースが、`package.json`に宣言のないパッケージをimportしている
- **THEN** 依存の検査は失敗する
- **AND** 未宣言のパッケージ名と、importしているファイルを報告する

#### Scenario: 実行時に読むパッケージを束ねない宣言をする

- **WHEN** `next.config.ts`の`serverExternalPackages`が、ビルドで束ねず実行時に読むパッケージを名指しする
- **THEN** そのパッケージはいずれも`package.json`に宣言されている
- **AND** 宣言のないパッケージを`serverExternalPackages`へ書くことは検査で失敗する

#### Scenario: 宣言済みのパッケージだけをimportする

- **WHEN** ソースのimportがすべて宣言済みか`node:`組み込みか`@/`エイリアスに当たる
- **THEN** 依存の検査は成功する

### Requirement: ライセンス一覧は実行時に読む依存を含む

配布物のライセンス一覧は、`webpack-license-plugin`が束ねる依存に加えて、`serverExternalPackages`の全パッケージを含まなければならない（MUST）。一覧の版とライセンス名は、導入済みの`node_modules`から読む（MUST）。

#### Scenario: 実行時に読む依存を含める

- **WHEN** 利用者がライセンスページを開く
- **THEN** 一覧は`serverExternalPackages`の全パッケージを、導入済みの版とライセンス名で示す
- **AND** `webpack-license-plugin`の出力に載らないパッケージも欠けない

#### Scenario: 実行時に読む依存を増やす

- **WHEN** `serverExternalPackages`にパッケージを加える
- **THEN** ライセンス一覧にそのパッケージが現れる
- **AND** 手書きの一覧の更新を必要としない

#### Scenario: 導入済みの版とライセンス名を読む

- **WHEN** ライセンス一覧を組み立てる
- **THEN** 各パッケージの版とライセンス名は`node_modules`の`package.json`から読む
- **AND** ソースに書いた固定値を表示しない
