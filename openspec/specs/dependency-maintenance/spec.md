# dependency-maintenance Specification

## Purpose

依存更新を検証した単位で採用し、不具合のある経路だけを取り消すための条件を定める。利用者向けの動作と、元データから交通キャッシュを再生成する機能を、依存の移行後も保つ。

## Requirements

### Requirement: 検証済みの段階を独立して採用する

作業者は互換範囲の10パッケージ、GTFS経路、Google Maps経路、Prisma経路の順で変更を検証しなければならない（MUST）。採用する各段階を独立したコミットで記録する。

#### Scenario: 段階の変更を採用する

- **WHEN** 対象段階の監査と機能検証が成功する
- **THEN** 作業者は対象段階の変更と検証結果をコミットする
- **AND** 次の段階は直前に採用した状態から開始する

### Requirement: 不具合のある経路だけを取り消す

作業者は追加3経路のいずれかで動作不良を確認した場合、その経路の変更を取り消さなければならない（MUST）。前段階までの採用済み変更を維持し、失敗の理由と残存警告を記録して次の経路へ進む。検証不足の経路を成功として採用しない。

#### Scenario: 経路の移行で検索が失敗する

- **WHEN** ある経路の移行後に、移行前は成功した経路検索が失敗する
- **THEN** 作業者はその経路の変更だけを取り消す
- **AND** 直前の採用状態で該当検証が成功することを確認する
- **AND** 後続の経路は取り消し後の状態から試す

#### Scenario: 必要な実行環境が使えない

- **WHEN** 環境や認証情報が不足し、代替検証でも対象変更の互換性を判断できない
- **THEN** 作業者は未検証と未採用の理由を記録する
- **AND** その経路の試行差分を残さず、後続の独立した経路へ進む

### Requirement: 更新後も利用者向けの入出力を保つ

システムは依存更新後もGTFS取込、経路検索、地図、画像、PDFの入出力を保たなければならない（MUST）。APIの認証、入力制限、エラー処理を維持する。PDFの内容と用紙設定は`printed-route-sheet`と`printed-route-map`が定める。

#### Scenario: 更新後に既存形式の入力を処理する

- **WHEN** 利用者が既存形式で経路検索、地図取得、PDF生成を実行する
- **THEN** システムは既存形式の結果を返す
- **AND** 不正入力は既存の入力制限とエラー処理に従う

#### Scenario: 更新後にPDFを生成する

- **WHEN** 依存を更新した後、経路のある検索結果からPDFを生成する
- **THEN** PDFはA4縦2ページで、1ページ目にルート情報、2ページ目に地図を載せる
- **AND** 生成に失敗したときはPDFを返さずエラー応答を返す

### Requirement: 交通キャッシュを空の状態から再生成する

システムは設定された保存先に空の交通キャッシュを構築し、GTFSを取り込み、経路検索を提供しなければならない（MUST）。旧DBの保持、データ移行、旧クライアントとの互換動作を要求しない。構築、取込、検索は同じ設定済みDBを使う。

#### Scenario: キャッシュが存在しない状態から起動する

- **WHEN** 作業者が旧キャッシュのない隔離環境で通常の構築・起動手順を実行する
- **THEN** システムは設定された保存先にDBを構築してGTFSを取り込む
- **AND** 取込後のデータで停留所、便、運行日を使う経路検索が成功する

#### Scenario: キャッシュを再生成する

- **WHEN** 作業者が隔離環境のキャッシュを破棄して通常の構築・起動手順を再実行する
- **THEN** システムは元のGTFSから再び検索可能なDBを生成する
- **AND** 作業用DB以外のファイルを削除しない

### Requirement: 監査と未検証事項を段階ごとに報告する

作業者は各段階の採用または取消し後に、全依存と開発依存を除く監査結果を記録しなければならない（MUST）。報告は対象の解決値、検証結果、残存警告の依存経路と理由を含む。ローカル検証を本番反映の完了として扱わない。

#### Scenario: 一部の経路を採用しない

- **WHEN** 作業者が一部の移行を取り消して他の移行を採用する
- **THEN** 最終報告は採用したコミットと取り消した経路を示す
- **AND** 取り消しによって残る警告と未検証事項を明記する
- **AND** 全脆弱性を解消したと報告しない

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
