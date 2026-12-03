# Spec Delta

## MODIFIED Requirements

### Requirement: 実行時の外部取得をしない

場所ページはビルドartifactを場所の表示の正とし、実行時に公開グラフ、OSMタグミラー、カテゴリ語彙、WheelMap、Wikimediaを取得してはならない（MUST NOT）。写真はビルドで生成した派生画像だけを参照し、WikimediaのURLを出力してはならない（MUST NOT）。artifactが欠落または不正な場合は、外部へフォールバックせずデータエラーを表示する（MUST）。最寄りのバス停の算出はサーバー内の停留所データと徒歩ネットワークだけを使い、外部への取得要求を伴わない（MUST）。

#### Scenario: artifactだけで表示する

- **WHEN** 場所ページを表示する
- **THEN** ページはartifactの場所だけを使う

#### Scenario: 写真を外部から取得しない

- **WHEN** 場所ページを表示する
- **THEN** 写真の取得先はビルドで生成した派生画像だけである

#### Scenario: artifactが欠落している

- **WHEN** artifactが欠落または不正である
- **THEN** 場所ページはデータエラーを表示し、外部取得をしない

#### Scenario: 最寄りのバス停を外部へ問い合わせない

- **WHEN** 場所詳細が最寄りのバス停と徒歩距離を表示する
- **THEN** 停留所データと徒歩ネットワークをサーバー内で読み、外部へ取得要求を送らない
