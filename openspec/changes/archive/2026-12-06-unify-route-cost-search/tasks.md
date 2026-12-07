# Tasks

## 1. パラメータと費用の関数

- [x] 1.1 `TRANSIT_PARAMS` に `MAX_WALK_TO_STOP_WHEN_WALKING_METERS`（1500）と、優先条件ごとの重み `ROUTE_COST_WEIGHTS`（`W_walk`、`W_wait`、`W_board`、`W_steps`）を追加する。`transit-params.test.ts` に2つの優先条件の重みを確かめるテストを足し、`npm test -- transit-params` が通ることを確認する。
- [x] 1.2 費用を求める純関数 `calculateRouteCost` を `route-cost.ts` に追加する。入力は徒歩メートル、最初の待ち分、乗り換え待ち分、乗降回数、乗車分、階段を通る徒歩区間の数、優先条件とする。`route-cost.test.ts` を書き、`route-cost` 仕様の「費用の構成」「優先条件による重みの切り替え」「表示する値への費用の不使用」の各シナリオが通ることを確認する。
- [x] 1.3 優先条件から候補の徒歩距離の上限を返す関数 `walkLimitMetersFor` を `route-cost.ts` に追加する。歩きたくないでは750、歩いてもいいでは1500を返すテストを足し、`stop-candidate-selection` 仕様の上限のシナリオが通ることを確認する。

## 2. 候補の選択を費用へ置き換える

- [x] 2.1 `selectBestRouteCandidate` を費用による比較へ置き換える。引数に徒歩メートル、待ち分、乗降回数、階段の数を渡し、費用が最小の候補を返す。費用が同じときは到着時刻、到着時刻が同じときは徒歩距離で選ぶ。`TRANSFER_AVOIDANCE_THRESHOLD_MINUTES` を削除する。`route-result-ranking.test.ts` を `route-selection` 仕様のシナリオへ書き換え、`npm test -- route-result-ranking` が通ることを確認する。
- [x] 2.2 到着時刻指定では指定時刻までに着く候補だけを比較対象にし、最初の待ち分を費用に入れない。到着時刻指定のシナリオを `route-result-ranking.test.ts` に足し、通ることを確認する。

## 3. 探索を1つにまとめる

- [x] 3.1 `searchRoute` から `findConventionalRoute` と `findRouteWithNearbyStops` の2段構成をなくし、次の1つの探索にまとめる。出発地と目的地のそれぞれから歩ける範囲の停留所を `selectNearbyStops` で上限まで取り、停留所の組み合わせごとに `TimeTableRouter.findOptimalRoute` で直通と乗り換え1回を列挙し、全候補に費用を計算して `selectBestRouteCandidate` へ渡す。`findNearestStop` と `findConventionalRoute` を削除する。`transit-service-stops.test.ts` を新しい探索へ書き換え、`npm test -- transit-service-stops` が通ることを確認する。
- [x] 3.2 探索に渡す徒歩距離の上限を `walkLimitMetersFor` から取る。歩きたくないでは最寄り停留所が750メートルを超えた時点で `blockedBy` を返し、歩いてもいいでは1500メートルを超えた時点で返す。`blockedBy` を返すケースと返さないケースのテストを `transit-service-stops.test.ts` に足し、`stop-candidate-selection` 仕様の「全ての検索経路での徒歩距離上限の適用」のシナリオが通ることを確認する。
- [x] 3.3 選ばれた経路の徒歩距離、階段、坂、折れ線を実測値のまま `RouteSearchOutcome` へ入れる。費用を `RouteSearchOutcome` や `Journey` に入れない。`transit-service-stops.test.ts` の徒歩距離・階段・坂のテストが重みを掛けない値で通ることを確認する。

## 4. 案内文を新しい上限へ合わせる

- [x] 4.1 `IntegratedRouteDisplay` の「バス停が遠すぎます」の案内文を、検索に使った上限の値から引くように直す。`blockedBy` に使った上限の値を加えるか、`blockedBy` を優先条件から引ける形にして、750と1500の両方の文が出るようにする。`RouteSearchResults.test.tsx` に750と1500の文のテストを足し、`npm test -- RouteSearchResults` が通ることを確認する。

## 5. 全体の確認

- [x] 5.1 2026年12月5日10時、和泉橋南から千代田区障害者よろず相談 Lightへの検索を、歩いてもいいと歩きたくないの両方で実行し、岩本町ほほえみプラザからちよだプラットホームスクエア入口までの直通（徒歩992メートル）が返ることを確認する。優先条件で結果が変わることを、千代田区役所（歩きたくない239メートル、歩いてもいい672メートル）で確認する。`npm test` と `npm run lint` が通ることを確認する。
- [x] 5.2 `openspec validate unify-route-cost-search --strict` が通ることを確認する。
