# Tasks

## 1. 上限の一本化をテストで固定する

- [x] 1.1 `src/lib/transit/__tests__/route-cost.test.ts` の `walkLimitMetersFor` のdescribeを削除し、`calculateRouteCost` と重みのテストだけを残す。あわせて `src/lib/transit/__tests__/transit-params.test.ts` の「歩いてもいい場合の徒歩距離の上限は歩きたくない場合より広い」を削除する。この2つはテストを消すだけなのでREDにはならない。`npm test -- route-cost`（`--testPathPattern route-cost`）と `npm test -- transit-params` が通ることを確認する。
- [x] 1.2 `src/lib/transit/__tests__/stop-candidate-selection.test.ts` の「歩いてもいい場合の上限は1500メートルである」を、「歩いてもいい場合も750メートルを超えれば経路を返さない」へ書き換える。優先条件が「歩いてもいい」で目的地の最寄り停留所が750メートルを超え1500メートル以内のとき、`blockedBy.limitMeters` が750になり経路を返さないことを確かめる。`npm test -- stop-candidate-selection` が失敗することを確認する（RED）。
- [x] 1.3 `src/lib/transit/__tests__/transit-service-stops.test.ts` の「歩いてもいい場合、800メートルを超える徒歩を含む直通も選べる」を、「歩いてもいい場合も800メートルの徒歩を含む直通は選ばない」へ書き換える。`journeys` が空で `blockedBy.field` が `destination`、`limitMeters` が750になることを確かめる。`npm test -- transit-service-stops` が失敗することを確認する（RED）。
- [x] 1.4 `src/components/features/__tests__/IntegratedRouteDisplay.test.tsx` の「歩いてもいいで上限を超えたときは、歩く距離を減らす別の優先条件を案内する」を、「上限を超えたときは別の優先条件を案内しない」へ書き換える。`prioritizeSpeed` を渡しても「優先条件を」で始まる文が出ないことを確かめる。`src/components/features/__tests__/RouteSearchResults.test.tsx` の「歩いてもいいで上限を超えたときは、入力画面の優先条件を変える案内を出す」も同じ期待へ書き換える。案内文の距離を確かめるテストは、渡した `blockedBy.limitMeters` がそのまま出る伝票として扱うため、1500を渡す期待をそのまま残す。`npm test -- IntegratedRouteDisplay` と `npm test -- RouteSearchResults` が失敗することを確認する（RED）。

## 2. 定数と関数を削除し、探索が750を直に読む

- [x] 2.1 `src/lib/transit/transit-params.ts` から `MAX_WALK_TO_STOP_WHEN_WALKING_METERS` とそのコメントを削除し、`MAX_WALK_TO_STOP_METERS` のコメントを「優先条件に関係なく候補に含める上限」へ直す。`npm test -- transit-params` が通ることを確認する。
- [x] 2.2 `src/lib/transit/route-cost.ts` から `walkLimitMetersFor` を削除する。`src/lib/transit/transit-service.ts` の `searchRoute` で、`walkLimitMetersFor` の呼び出しを `TRANSIT_PARAMS.MAX_WALK_TO_STOP_METERS` に置き換え、importからも落とす。`npm test -- route-cost` と `npm test -- stop-candidate-selection` と `npm test -- transit-service-stops` が通ることを確認する（GREEN）。

## 3. 表示から別の優先条件の案内を落とす

- [x] 3.1 `src/components/features/IntegratedRouteDisplay.tsx` から、上限超過時の「歩く距離を減らすには、優先条件を…」の段落と `prioritizeSpeed` prop を削除する。`src/components/features/RouteSearchResults.tsx` から `prioritizeSpeed` の受け渡しを落とす。`npm test -- IntegratedRouteDisplay` と `npm test -- RouteSearchResults` が通ることを確認する（GREEN）。
- [x] 3.2 `IntegratedRouteDisplay` の「バス停が遠すぎます」の案内文が、`blockedBy.limitMeters` をそのまま表示することを確かめる。`src/components/features/__tests__/IntegratedRouteDisplay.test.tsx` に、`blockedBy.limitMeters` へ750以外の値を渡すと案内文の数値もその値になるテストがあることで確認する。`npm run typecheck` が通ることを確認する。

## 4. 統合の確認

- [x] 4.1 `npm run test` を通し、優先条件で上限が変わることを前提にしたテストが残っていないことを確認する。`grep -rn "WALK_TO_STOP_WHEN_WALKING\|walkLimitMetersFor" src` が何も返さないことを確かめる。
- [x] 4.2 `npm run lint` と `npm run typecheck` を通し、`openspec validate unify-walk-limit-to-750 --strict` が通ることを確認する。

## Workflow follow-up

- 2.5.0のリリースノートは歴史として残し、書き換えない。挙動の後退は次のリリースノートで述べる。
- 仕様への反映と `openspec archive` は、実装のレビュー後に作業者が行う。
