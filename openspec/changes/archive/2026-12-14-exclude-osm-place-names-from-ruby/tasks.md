# Tasks

## 1. 地点表記に名前の出所を持たせる

- [x] 1.1 `src/lib/transit/__tests__/route-place-display.test.ts` に、名前の出所が地点索引のとき `labelFromLocationIndex` を `true` で持ち、カタログのとき持たず、住所や座標を主表示にしたときも持たない契約を足して失敗させる。`DATA_STATE_DIR=.jest/state NODE_ENV=test npx jest --selectProjects unit --runTestsByPath src/lib/transit/__tests__/route-place-display.test.ts` で RED を確かめる。
- [x] 1.2 `src/lib/transit/__tests__/route-place-resolver.test.ts` と `src/lib/transit/__tests__/search-routes.test.ts` に、出発地のOSM要素、目的地の施設ID、OSM要素（施設データのレコードあり・なし）、座標の各分岐で名前の出所が正しく渡る契約を足し、既存の地点表記の期待値も新しい形へ直して失敗させる。`DATA_STATE_DIR=.jest/state NODE_ENV=test npx jest --selectProjects unit --runTestsByPath src/lib/transit/__tests__/route-place-resolver.test.ts src/lib/transit/__tests__/search-routes.test.ts` で RED を確かめる。
- [x] 1.3 `src/lib/transit/route-place-display.ts` に `labelFromLocationIndex` を足し、`src/lib/transit/route-place-resolver.ts` と `src/lib/transit/search-routes.ts` で判定した出所を渡す。1.1 と 1.2 のテストが通ることを確かめる。

## 2. 地点行の名前のルビ

- [x] 2.1 `src/components/features/__tests__/StopTimeDisplay.test.tsx` に、`rubyStopName` の既定で名前と住所が `ruby-text` を持ち、`false` のとき名前だけが持たない契約を足す。`src/components/features/__tests__/IntegratedRouteDisplay.test.tsx` に、地点索引の名前を持つ地点行の名前が `ruby-text` を持たず住所と時刻が持ち、カタログの名前を持つ地点行の名前が持つ契約を足す。`src/app/routes/__tests__/page.test.tsx` に、OSM要素の目的地（名前 `神田警察署`、住所 `千代田区神田錦町三丁目10番`）の地点行で、名前の `span` が `ruby-text` を持たず住所の `span` が持つ契約を足して失敗させる。`DATA_STATE_DIR=.jest/state NODE_ENV=test npx jest --selectProjects unit --runTestsByPath src/components/features/__tests__/StopTimeDisplay.test.tsx src/components/features/__tests__/IntegratedRouteDisplay.test.tsx src/app/routes/__tests__/page.test.tsx` で RED を確かめる。
- [x] 2.2 `src/components/features/StopTimeDisplay.tsx` に `rubyStopName`（既定 `true`）を足し、`src/components/features/IntegratedRouteDisplay.tsx` が地点行の `labelFromLocationIndex` に応じて `false` を渡す。2.1 のテストが通ることを確かめる。

## 3. OSM要素の目的地の見出しのルビ

- [x] 3.1 `src/components/features/__tests__/RouteSearchResults.test.tsx` のOSM要素の目的地の契約を、要素名の `h2` が `ruby-text` を持たず、`車いす情報` の `h3` が持つ形へ書き換え、施設IDの目的地の `h2` が `ruby-text` を持つ契約は残す。`src/app/routes/__tests__/page.test.tsx` に、OSM要素の目的地で施設情報の `h2` が `ruby-text` を持たず、施設IDの目的地で持つ契約を足して失敗させる。`DATA_STATE_DIR=.jest/state NODE_ENV=test npx jest --selectProjects unit --runTestsByPath src/components/features/__tests__/RouteSearchResults.test.tsx src/components/features/__tests__/DestinationFacilitySection.test.tsx src/app/routes/__tests__/page.test.tsx` で RED を確かめる。
- [x] 3.2 `src/components/features/OsmDestinationSection.tsx` の `h2` から `ruby-text` を外し、`DestinationFacilitySection` の `h2` と区切りの `h3` は変えない。3.1 のテストが通ることを確かめる。

## 4. 統合確認

- [x] 4.1 `npm test` を実行し、単体・サーバーの全テストが通ることを確かめる。
- [x] 4.2 `npm run lint` と `npm run typecheck` を実行し、指摘がないことを確かめる。
- [x] 4.3 `openspec validate exclude-osm-place-names-from-ruby --strict` を実行し、仕様差分とタスクの形式に指摘がないことを確かめる。
- [x] 4.4 ローカルのNext.jsを起動し、ルビ表示を有効にして、OSM要素を目的地にした結果ページで地点行の名前と施設情報の見出しにルビが付かず住所には付くこと、施設IDを目的地にした結果ページで施設名にルビが付くことを確認する。

## Workflow follow-up

- レビュー後に変更をアーカイブし、`route-search-results` と `ruby-readings` の差分が main spec へ反映されたことを確かめる。
