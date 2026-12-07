# Tasks

## 1. 階段の重みを優先条件ごとに分ける

- [x] 1.1 `TRANSIT_PARAMS.ROUTE_COST_WEIGHTS` の `steps` を `avoidWalking` で24、`allowWalking` で1.54にする。`transit-params.test.ts` に、階段の重みが優先条件で切り替わることと、歩きたくないの階段の重みが歩いてもいいより大きいことを確かめるテストを足し、`npm test -- transit-params` が通ることを確認する。
- [x] 1.2 `route-cost.test.ts` に、`route-cost` 仕様の「歩きたくない場合の階段の重み」と「歩いてもいい場合の階段の重み」のシナリオを足す。階段1本の費用が、歩きたくないで徒歩200メートル、歩いてもいいで徒歩50メートルの費用と同じになることを確かめ、`npm test -- route-cost` が通ることを確認する。

## 2. 実データで確認する

- [x] 2.1 2026年12月5日10時、和泉橋南から千代田区役所への検索を、歩きたくないで実行し、秋葉原駅中央口で降りる階段なしの直通が返ることを確認する。歩いてもいいで実行し、神田駅前で降りる直通が返ることを確認する。和泉橋南から千代田区障害者よろず相談 Light への検索が、両方の優先条件で岩本町ほほえみプラザからの直通のままであることを確認する。`npm test` と `npm run lint` が通ることを確認する。
- [x] 2.2 `openspec validate differentiate-stair-cost-by-priority --strict` が通ることを確認する。
