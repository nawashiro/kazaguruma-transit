# Proposal

## Why

優先条件「歩いてもいい、早く着きたい」で停留所候補の上限を1500メートルへ広げたが、この上限は経路の質を上げていない。2026年12月7日10時の検索（起点: OSMノード5792840090、目的地: 千代田区立四番町図書館、はやさ優先）では、最寄り停留所までの徒歩が358メートルしかない目的地に対して、九段下で降りて1342メートル歩く直通を案内した。到着は11時33分で、優先条件を「なるべく歩きたくない」にした同じ検索の11時20分より遅い。遠くで降りて長く歩くほど遅くなるという、案内として成り立たない結果である。

入力画面の警告と選択の制限は、優先条件に関係なく750メートルで判定している。つまり利用者は入力画面で750メートルを超える地点を選べないのに、結果URLを直接開けば1500メートルまで通る。同じ徒歩距離の判定が2つの層に別々の値で存在し、上位の層だけが緩い。

750メートルは片道1区間の上限であり、往復では最大1500メートル歩ける構造は変えない。今回の問題は片道の上限を広げたことではなく、上限を優先条件で切り替えたことにある。

## What Changes

- 停留所候補の徒歩距離の上限を、優先条件に関係なく750メートルに一本化する。`MAX_WALK_TO_STOP_WHEN_WALKING_METERS`（1500）と、優先条件から上限を返す`walkLimitMetersFor`を削除する。
- 優先条件は、同じ750メートルの中で経路を比べる重みとしてだけ残す。徒歩、待ち、乗り換え、階段の重みは変えない。
- 上限を超えたときの案内から「歩く距離を減らすには、優先条件を『なるべく歩きたくない、時間がかかってもいい』に変えてください」を削除する。上限が一本化されると、優先条件を変えても超えた地点は選べないため、案内が嘘になる。
- `blockedBy.limitMeters`は応答の項目として残し、常に750を返す。既存のAPIの契約を変えない。
- **BREAKING**（挙動）: 優先条件「歩いてもいい、早く着きたい」で、最寄り停留所までの徒歩が750メートルを超える地点は、経路なしになる。従来は1500メートルまで経路を返していた。対象は千代田区の外縁に限られる。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `stop-candidate-selection`: 候補に含める徒歩距離の上限を、優先条件で切り替える規則から単一の750メートルへ変える。「歩いてもいい場合は広い範囲から候補を探す」シナリオを削除する。
- `route-search-results`: 上限を超えたときの案内から、別の優先条件を勧める文を削除する。案内文の距離は、経路検索がその地点を弾いた上限の値をそのまま示す。優先条件ごとの上限を前提にしたシナリオを削除する。

## Impact

- `src/lib/transit/transit-params.ts`: `MAX_WALK_TO_STOP_WHEN_WALKING_METERS`を削除する。
- `src/lib/transit/route-cost.ts`: `walkLimitMetersFor`を削除する。優先条件から重みを選ぶ`routePriorityFor`と`routeCostWeights`は残す。
- `src/lib/transit/transit-service.ts`: `searchRoute`が上限を`TRANSIT_PARAMS.MAX_WALK_TO_STOP_METERS`から直に取る。
- `src/components/features/IntegratedRouteDisplay.tsx`: 「バス停が遠すぎます」の別の優先条件の案内を削除し、`prioritizeSpeed`の受け取りを落とす。`src/components/features/RouteSearchResults.tsx`の受け渡しも落とす。
- `src/lib/transit/__tests__/transit-service-stops.test.ts`、`stop-candidate-selection.test.ts`、`route-cost.test.ts`、`transit-params.test.ts`、`src/components/features/__tests__/IntegratedRouteDisplay.test.tsx`、`RouteSearchResults.test.tsx`: 優先条件で上限が変わることを前提にした期待を、750固定の期待へ書き換える。
- 影響を受けない: 優先条件の重み、500メートルの警告線、入力画面の警告と選択の制限（もともと750）、PDFの組版、経路の時刻と距離の算出。
