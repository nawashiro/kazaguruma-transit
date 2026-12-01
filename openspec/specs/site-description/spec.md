# site-description Specification

## Purpose

サイトの説明文を一つの正本で定め、トップページ、Next.jsのmetadata、JSON-LD、PWA manifestが同じ文を出すようにする。初めて見る人と検索結果から来た人が同じ説明を受け取れるようにする。

## Requirements

### Requirement: 説明文の正本

サイトの説明文は`障害者・高齢者・支援者を対象に、地域福祉交通を利用した移動計画を支援するウェブアプリケーションです。`を正本としなければならない（MUST）。画面とメタデータは、それぞれの場所に文を写さず、正本の値を参照しなければならない（MUST）。

#### Scenario: 説明文の値を使う
- **WHEN** トップページと各メタデータの説明文を読み出す
- **THEN** すべて同じ正本の値を返す

### Requirement: トップページの説明

トップページは、h1の下に説明文の正本を表示しなければならない（MUST）。施設データの読み込みに失敗した画面も同じ説明文を表示しなければならない（MUST）。

#### Scenario: トップページを開く
- **WHEN** 利用者がトップページを開く
- **THEN** h1の下に`障害者・高齢者・支援者を対象に、地域福祉交通を利用した移動計画を支援するウェブアプリケーションです。`が読める

#### Scenario: 施設データの読み込みに失敗する
- **WHEN** 施設データの読み込みに失敗した画面を表示する
- **THEN** その画面にも同じ説明文が表示され、エラーは別に示される

### Requirement: Next.jsのmetadataの説明

`description`、`openGraph.description`、`twitter.description`は、説明文の正本と同じ文でなければならない（MUST）。

#### Scenario: metadataを読み出す
- **WHEN** root layoutのmetadataを読み出す
- **THEN** 3つの説明はすべて説明文の正本と同じ値になる

### Requirement: JSON-LDのWebApplicationの説明

JSON-LDの`WebApplication`の`description`は説明文の正本と同じ文でなければならない（MUST）。`audience.audienceType`は`障害者・高齢者と、その支援者`でなければならない（MUST）。

#### Scenario: JSON-LDを出力する
- **WHEN** root layoutがJSON-LDを出力する
- **THEN** `WebApplication.description`は説明文の正本と同じ値になる
- **THEN** `audience.audienceType`は`障害者・高齢者と、その支援者`になる

### Requirement: PWA manifestの説明

`public/manifest.json`の`description`は説明文の正本と同じ文でなければならない（MUST）。manifestのほかの項目は変えない（MUST NOT）。

#### Scenario: manifestを読む
- **WHEN** 配信されたmanifestを読む
- **THEN** `description`は説明文の正本と同じ値になる
- **THEN** `name`と`short_name`は変わらない
