# Proposal

## Why

カテゴリ一覧ページは、同じ場所IDが複数のカテゴリに現れると、内容を比べずにデータエラーにする。仕様 `location-catalog` は、同じIDを複数のカテゴリへ掲載してよいが内容は同一でなければならないと定めており、artifact の検証も同一内容の重複を許す。ページだけが拒否するため、仕様どおりのデータで一覧全体が表示できなくなる。

## What Changes

- カテゴリ一覧の重複判定を、IDの再出現ではなく内容の不一致に変える。
- 同一内容の重複は、参照先の各カテゴリに1件ずつ表示する。
- 内容が異なる重複は、従来どおりデータエラーにする。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

なし。既存の `location-catalog` の要件に実装を合わせる。

## Impact

- `src/app/locations/[category-id]/page.tsx`
- `src/app/locations/[category-id]/__tests__/page.test.tsx`
