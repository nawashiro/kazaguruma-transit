# Tasks

## 1. 費用から階段を外す

- [x] 1.1 `TRANSIT_PARAMS` の `ROUTE_COST_WEIGHTS.*.steps` を削除し、優先条件ごとの階段ペナルティ `STEPS_PENALTY_METERS`（`avoidWalking` 40、`allowWalking` 8）を追加する。`transit-params.test.ts` から階段の重みのテストを削り、`STEPS_PENALTY_METERS` が歩きたくない側で大きいことを確かめるテストを足して、`npm test -- transit-params` が通ることを確認する。
- [x] 1.2 `route-cost.ts` から `RouteCostInput.stepLegs` と `calculateRouteCost` の階段項を削除する。`route-cost.test.ts` の階段のテスト3件を削り、`route-cost` 仕様の「階段を費用に含めない」のシナリオを足して、`npm test -- route-cost` が通ることを確認する。
- [x] 1.3 `route-result-ranking.ts` の `RouteCandidateMetrics.stepLegs` と、`transit-service.ts` の候補構築から `stepLegs` を削除する。`route-result-ranking.test.ts` と `transit-service-stops.test.ts` から `stepLegs` を削り、`npm test -- route-result-ranking transit-service-stops` が通ることを確認する。

## 2. 階段ペナルティを徒歩探索で使う

- [x] 2.1 `WalkSearchOptions` に `stepPenaltyKm` を足し、`relaxFromSources` が定数 `STEPS_PENALTY_KM` の代わりにこれを使うようにする。省略時は現行の `STEPS_PENALTY_KM` を使う。`walk-network.test.ts` の「同じ長さなら階段を通らない経路を選ぶ」を、ペナルティを明示的に渡す形に直し、`npm test -- walk-network` が通ることを確認する。
- [x] 2.2 `walk-network.test.ts` に、ペナルティが大きいと短い階段経路より長い階段なし経路を選ぶこと、ペナルティが小さければ階段経路を選ぶこと、ペナルティを掛けても表示する距離がエッジの和のままであることを確かめるテストを足す。`walk-network` 仕様の「階段を避ける迂回」のシナリオが通ることを確認する。
- [x] 2.3 `selectNearbyStopsWithNearest` と `prepareWalkSearch` が階段ペナルティを受け取れるようにし、`searchRoute` が優先条件に対応するペナルティを渡すようにする。`transit-service-stops.test.ts` に、階段の多い格子で歩きたくない場合に階段を通らない停留所が選ばれるテストを足し、`npm test -- transit-service-stops` が通ることを確認する。

## 3. 全体の確認

- [x] 3.1 2026年12月5日10時の和泉橋南から千代田区障害者よろず相談 Lightへの検索を、歩いてもいいと歩きたくないの両方で実行し、経路が返ることを確認する。九段下から秋葉原駅で、歩きたくない場合に階段を通る経路が避けられることを確認する。`npm test` と `npm run lint` が通ることを確認する。
- [x] 3.2 `openspec validate make-step-weight-affect-route --strict` が通ることを確認する。
