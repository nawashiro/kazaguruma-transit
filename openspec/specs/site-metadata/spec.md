# site-metadata Specification

## Purpose

検索エンジンと共有先に対して、各ページが自分自身を指す URL とインデックス可否を一貫して示し、サイトマップを実際に公開しているページと一致させる。

## Requirements

### Requirement: ページ自身を指すcanonical

インデックスさせる各ページは、自分自身の絶対 URL を canonical として出力しなければならない（MUST）。canonical は `https` で始まり、クエリを含まず、末尾スラッシュを重ねてはならない（MUST NOT）。サイトのルートはオリジン自体を指す。

#### Scenario: 案内ページのcanonical

- **WHEN** 利用者が `/usage` を開く
- **THEN** canonical は `https://<配布先>/usage` を指し、トップを指さない

#### Scenario: 場所カテゴリのcanonical

- **WHEN** 利用者が `/locations/0702` を開く
- **THEN** canonical は `https://<配布先>/locations/0702` を指す

#### Scenario: 場所詳細のcanonical

- **WHEN** 利用者が場所詳細の URL を開く
- **THEN** canonical はその詳細 URL 自身を指し、トップを指さない

#### Scenario: トップのcanonical

- **WHEN** 利用者が `/` を開く
- **THEN** canonical は `https://<配布先>` を指し、パスを付けない

### Requirement: ページ自身を指すOpen Graph URL

インデックスさせる各ページの `og:url` は canonical と同じ絶対 URL でなければならない（MUST）。ページが独自の Open Graph 情報を持つ場合も、サイト共通の `og:locale` と `og:type` を保たなければならない（MUST）。

#### Scenario: 独自Open Graphを持つ案内ページ

- **WHEN** `/beginners-guide` を開く
- **THEN** `og:url` は `https://<配布先>/beginners-guide` を指し、`og:locale` と `og:type` も出力される

#### Scenario: 独自Open Graphを持たないページ

- **WHEN** `/award` を開く
- **THEN** `og:url` は `https://<配布先>/award` を指す

### Requirement: インデックス対象外ページのnoindex

ログイン、アカウント作成、設定、レート制限、経路検索結果、意見交換の全階層は `noindex` を出力しなければならない（MUST）。1 つのページが同時に `index` と `noindex` を出力してはならない（MUST NOT）。

#### Scenario: ログインページ

- **WHEN** `/login` を開く
- **THEN** robots は `noindex` を含み、`index` を含まない

#### Scenario: 意見交換の配下

- **WHEN** `/discussions`、`/discussions/create`、`/discussions/manage`、`/discussions/[naddr]` のいずれかを開く
- **THEN** すべて robots は `noindex` を含む

#### Scenario: 存在しないページ

- **WHEN** 存在しない URL を開く
- **THEN** robots は `noindex` だけを出力し、`index` を含まない

### Requirement: サイトマップの収録URL

サイトマップは、インデックスさせる公開ページだけを収録しなければならない（MUST）。収録対象はトップ、初心者ガイド、使いかた、サイト案内、受賞、ライセンス、場所カテゴリ、場所詳細とする。リダイレクトする URL と `noindex` のページを収録してはならない（MUST NOT）。

#### Scenario: 場所のページを収録する

- **WHEN** サイトマップを読む
- **THEN** 存在する場所カテゴリと場所詳細の URL がすべて含まれる

#### Scenario: サイト案内を収録する

- **WHEN** サイトマップを読む
- **THEN** `/site-guide` の URL が含まれる
- **THEN** `/site-guide` の canonical は同じ URL を指す

#### Scenario: リダイレクトするURLを収録しない

- **WHEN** サイトマップを読む
- **THEN** `/locations` は含まれず、カテゴリの URL だけが含まれる

#### Scenario: noindexのページを収録しない

- **WHEN** サイトマップを読む
- **THEN** `/login`、`/settings`、`/routes`、`/discussions` 系は含まれない

#### Scenario: ビルド時刻を最終更新にしない

- **WHEN** サイトマップを読む
- **THEN** 取得した時刻を `lastModified` として出力しない

### Requirement: サイト内URLの同一オリジン

canonical、`og:url`、サイトマップの `loc` は、公開設定の `appUrl` と同じオリジンを使わなければならない（MUST）。`appUrl` の末尾スラッシュを URL の組み立てで重複させてはならない（MUST NOT）。

#### Scenario: 末尾スラッシュ付きの設定

- **WHEN** `appUrl` が `https://example.test/` である
- **THEN** サイトマップの `loc` は `https://example.test/usage` となり、`//usage` を含まない

#### Scenario: すべての出力がhttpsになる

- **WHEN** サイトマップと canonical を読む
- **THEN** すべての URL が `https` で始まる

### Requirement: 場所カテゴリページの固有metadata

場所カテゴリページの title と description は、カテゴリ名を含む固有の値でなければならない（MUST）。異なるカテゴリが同じ title を出力してはならない（MUST NOT）。

#### Scenario: 2つのカテゴリを比べる

- **WHEN** `/locations/0702` と `/locations/0801` の title を読む
- **THEN** どちらもカテゴリ名を含み、互いに異なる
