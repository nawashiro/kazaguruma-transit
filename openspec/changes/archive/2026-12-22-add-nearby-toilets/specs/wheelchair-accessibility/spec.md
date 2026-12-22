# Spec Delta

## MODIFIED Requirements

### Requirement: wheelchairタグの3状態への写像

ビルドは施設のOSMタグミラーの`wheelchair`を、`yes`は「全面」、`limited`は「一部」、`no`は「非対応」へ写像しなければならない（MUST）。未設定または未知の値は「情報なし」として区別する（MUST）。トイレの車いす状態はこの写像を使わず、`nearby-toilets`の規則に従う（MUST NOT）。

#### Scenario: 全面へ写像する

- **WHEN** OSM要素の`wheelchair`が`yes`である
- **THEN** その場所の状態は「全面」になる

#### Scenario: 一部へ写像する

- **WHEN** OSM要素の`wheelchair`が`limited`である
- **THEN** その場所の状態は「一部」になる

#### Scenario: 非対応へ写像する

- **WHEN** OSM要素の`wheelchair`が`no`である
- **THEN** その場所の状態は「非対応」になる

#### Scenario: 未設定を情報なしにする

- **WHEN** OSM要素に`wheelchair`がない
- **THEN** その場所の状態は「情報なし」になる

#### Scenario: 未知の値を情報なしにする

- **WHEN** OSM要素の`wheelchair`が`yes`・`limited`・`no`以外である
- **THEN** その場所の状態は「情報なし」になる

#### Scenario: トイレに施設の写像を使わない

- **WHEN** トイレの`wheelchair`が`yes`である
- **THEN** そのトイレの状態は施設の「全面」ではなく、`nearby-toilets`の車いす対応として表示される

### Requirement: 状態ごとの説明文

ビルドで施設の車いす状態として解決する値には、OSMの定義に沿った説明文を対応させなければならない（MUST）。「全面」は入口と全部の部屋に段差がないこと、「一部」は入口の段差が7センチ以下でほとんどの部屋に段差がないこと、「非対応」は入口に段差があり部屋は車いすで入れないことを伝える（MUST）。トイレの表示にはこの説明文を使わず、`nearby-toilets`の規則に従う（MUST NOT）。

#### Scenario: 全面の説明を表示する

- **WHEN** 状態が「全面」である
- **THEN** 入口と全部の部屋に段差がないことを表示する

#### Scenario: 一部の説明を表示する

- **WHEN** 状態が「一部」である
- **THEN** 入口に7センチ以下の段差があり、ほとんどの部屋に段差がないことを表示する

#### Scenario: 非対応の説明を表示する

- **WHEN** 状態が「非対応」である
- **THEN** 入口に段差があり、部屋は車いすで入れないことを表示する

#### Scenario: トイレには施設向けの説明文を使わない

- **WHEN** 車いす対応のトイレを表示する
- **THEN** 入口や部屋に段差がないことを説明する施設向けの文言を表示しない
