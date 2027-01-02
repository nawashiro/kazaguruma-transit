# Spec Delta

## MODIFIED Requirements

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
