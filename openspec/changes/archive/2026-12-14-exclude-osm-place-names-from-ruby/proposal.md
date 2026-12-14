# Proposal

## Why

実行時ルビは対象の文字を形態素解析とカスタム読み仮名辞書で読む。地点索引が持つOSMの施設名・要素名は収録が限られない開いた集合であり、誤読を辞書で網羅できない。経路検索結果の目的地に「神田警察署」のような要素名を出すと、辞書にない固有名詞の誤読がそのまま残る。一方、場所一覧と場所詳細が表示する施設はカタログに収録された限られた集合であり、辞書で読みを保証できる。

## What Changes

- 経路検索結果の地点行で主表示が地点索引（OSM）から得た施設名・要素名であるとき、その名前にルビを付けない。住所、時刻、停留所名、路線名、乗換の案内のルビは残す。
- OSM要素の目的地に続く施設情報の`h2`（要素名）にルビを付けない。`車いす情報`などの区切り見出し（`h3`）のルビは残す。
- 施設データのレコードがある目的地（カタログ施設）の地点行と`h2`は、辞書の読みでルビを付けたままとする。
- 名前が地点索引から得たものかどうかを地点表記のモデルに持たせ、地点行の描画側がルビの有無を決める。
- `ruby-readings`のルビ対象の例外に、経路検索結果の地点行とOSM要素の見出しに表示する地点索引由来の名前を加える。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `route-search-results`: 地点行とOSM要素の目的地の見出しで、地点索引から得た名前をルビ対象にしない要件を追加し、OSM要素名にルビを付ける既存要件を置き換える。
- `ruby-readings`: 利用者に見える日本語をルビ対象にする要件に、地点索引から得た名前の例外を加える。

## Impact

- `src/lib/transit/route-place-display.ts`（名前の出所を持つ地点表記）
- `src/lib/transit/route-place-resolver.ts`、`src/lib/transit/search-routes.ts`（出所の受け渡し）
- `src/components/features/StopTimeDisplay.tsx`、`src/components/features/IntegratedRouteDisplay.tsx`（地点行の名前のルビ）
- `src/components/features/OsmDestinationSection.tsx`（要素名の見出しのルビ）
- 上記の単体テストと、経路検索結果ページのHTML契約テスト
