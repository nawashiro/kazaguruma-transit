# Proposal

## Why

階段の重み `ROUTE_COST_WEIGHTS.*.steps` が経路の選択に効いていない。費用には足されているが、比較の対象になる経路が1本しかなく、重みをいくら変えても勝者が変わらない。

計測した事実は次のとおりである。九段下から秋葉原駅への徒歩優先の探索では、候補2432件のうち2396件が階段を含む。全候補が階段を含むため、重みを0から24000まで1000倍に変えても勝者は同じだった。

原因は `walkLeg` が最短経路を1本だけ返すことにある。階段を含む最短経路しか見つからなければ、階段を通らない別の経路は探索に現れない。外側で掛ける重みは存在しない比較対象に掛かっている。

しかも、階段を避ける道はすぐそこにある。九段下から千代田保健所までは139mで階段4本を通るが、262mで階段0本の道がある。迂回は123mである。和泉橋南から美倉橋南も527m（5本）に対して606m（0本）、迂回は79mである。にもかかわらず避けないのは、`walk-network` の `STEPS_PENALTY_KM` が1本あたり1ミリメートルだからである。4本でも4mmで、27mの迂回に遠く及ばない。

## What Changes

- 費用の式から階段の重みを外す。`ROUTE_COST_WEIGHTS` の `steps` と、`route-cost` の `stepLegs` をなくす。
- 階段の回避を `walk-network` の1本の経路選択に戻す。`STEPS_PENALTY_KM` を、意味のある迂回の長さ（メートル単位）にする。
- ペナルティを優先条件で切り替えられるようにする。「なるべく歩きたくない、時間がかかってもいい」では大きく、「歩いてもいい、早く着きたい」では小さくする。
- 表示する徒歩距離にペナルティを含めない規則は変えない。

## Capabilities

### New Capabilities

なし。既存の能力の変更に収まる。

### Modified Capabilities

- `route-cost`: 費用から階段の重みと `stepLegs` を外し、階段は徒歩経路の選択で扱うと定める。
- `walk-network`: 階段のペナルティを1ミリメートルから、迂回してでも避ける長さへ変える。優先条件ごとの値を定め、同距離のタイブレークという位置づけから、徒歩距離との交換へ変える。

## Impact

- `src/lib/transit/route-cost.ts` の `RouteCostInput.stepLegs` と `calculateRouteCost` の階段項を削除する。
- `src/lib/transit/route-result-ranking.ts` の `RouteCandidateMetrics.stepLegs` を削除する。
- `src/lib/transit/transit-service.ts` の候補構築から `stepLegs` を削除する。
- `src/lib/transit/transit-params.ts` の `ROUTE_COST_WEIGHTS.*.steps` を削除し、`walk-network` が使う階段ペナルティの値を加える。
- `src/lib/transit/walk-network.ts` の `relaxFromSources` が、定数ではなく利用者から渡されたペナルティを使うようにする。
- `src/lib/transit/stop-selection.ts` と `searchRoute` が、優先条件に対応するペナルティを徒歩探索へ渡す。
- 階段が経路の選択を変えることを確かめるテストを、`walk-network` と `transit-service-stops` に足す。
- `route-cost.test.ts` と `route-result-ranking.test.ts` から、階段の重みのテストを削除する。
