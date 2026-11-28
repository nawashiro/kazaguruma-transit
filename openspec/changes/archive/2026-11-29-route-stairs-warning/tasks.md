# Tasks

## 1. artifact v2と抽出

- [x] 1.1 `src/lib/transit/walk-network.ts`で`WALK_NETWORK_VERSION`を2にし、`WalkNetworkArtifact`へ`steps: WalkNetworkEdgeRow[]`を足す。`parseWalkNetwork`が`steps`を必須の配列として読み、両端が`nodes`にあり、組が`edges`に含まれることを検査する。`src/lib/transit/__tests__/walk-network.test.ts`へ、`steps`を持つartifactを受け付ける、`steps`が`edges`にない組を拒否する、`steps`が`nodes`にない端点を拒否するテストを先に書き、REDを確認してから実装する。
- [x] 1.2 `serializeWalkNetwork`が`steps`を`edges`と同じ規則（1行1要素、`a`、`b`の昇順）で書き出すテストを`src/lib/transit/__tests__/walk-network.test.ts`へ先に書き、REDを確認してから実装する。既存の`lineArtifact`と`crossArtifact`などのfixtureへ空の`steps`を足し、`npm run test:unit -- walk-network`が通ることを確認する。
- [x] 1.3 `scripts/lib/osm-walk-extract.ts`で、`highway=steps`かつ`conveying=yes`でないwayが作るエッジを階段として記録する。`WalkExtractResult`へ`steps: WalkEdge[]`を足し、最大の連結成分に残ったエッジだけを含める。`scripts/__tests__/osm-walk-extract.test.ts`へ、`highway=steps`の道が階段になる、`conveying=yes`は階段にならない、`highway=footway`は階段にならない、連結成分から落ちた階段を含めない、テストを先に書き、REDを確認してから実装する。
- [x] 1.4 `scripts/lib/walk-network-build.ts`の`buildWalkNetworkArtifact`が`contents.steps`からartifactの`steps`を作り、IDの昇順に並べるテストを`scripts/__tests__/walk-network-build.test.ts`へ先に書き、REDを確認してから実装する。`walkNetworkDigest`が階段の変更で変わることも同じテストで確認する。
- [x] 1.5 `npm run update-walk-network`を実行して`data/walk-network.json`を再生成し、`steps`が1,500本以上2,000本以下であることと、`edges`と`nodes`の件数が再生成前と同じであることを確認する。`docs/how-to/update-walk-network.md`の「ネットワークの中身」へ`steps`の説明と、`conveying=yes`を階段から外す判断を書き、`npm run test:unit -- walk-network`と`npx tsc --noEmit`が通ることを確認する。

## 2. 探索の階段判定

- [x] 2.1 `buildWalkGraph`が`steps`から`steps: Uint8Array`を作る（有向エッジごと、両方向に同じ値）。`src/lib/transit/__tests__/walk-network.test.ts`へ、階段エッジの両方向が1になり、ほかのエッジが0になるテストを先に書き、REDを確認してから実装する。
- [x] 2.2 `relaxFromSources`の比較を`実際の距離 + STEPS_PENALTY_KM × 階段フラグ`にし、`WalkSearchResult`へ`distances`（実際の距離）、`previous`、`stepsOnPath`を返させる。`limitKm`は実際の距離で打ち切る。`src/lib/transit/__tests__/walk-network.test.ts`へ、同じ長さの階段経路と階段なし経路で階段なしを選ぶ、階段経路しかないときは階段を選ぶ、`distances`がペナルティを含まない、`limitKm`が実際の距離で判定する、テストを先に書き、REDを確認してから実装する。
- [x] 2.3 `walkLeg`の戻り値へ`containsSteps`を足し、両端が同じノードに接続するときは`false`にする。`searchFromMany`を使う`WalkAccessIndex`と`selectNearbyStops`が、同じ距離なら階段を通らない停留所を選ぶことを、`src/lib/transit/__tests__/stop-access.test.ts`と`src/lib/transit/__tests__/stop-selection.test.ts`へテストを先に書き、REDを確認してから実装する。

## 3. 経路結果への受け渡し

- [x] 3.1 `src/lib/transit/transit-service.ts`の`findConventionalRoute`と`findRouteWithNearbyStops`で、`walkLeg`の`containsSteps`を`RouteSearchOutcome`の`originWalkHasSteps`と`destinationWalkHasSteps`へ渡す。`src/types/core.ts`の`RouteResponse.data`にも2つの任意項目を足す。`src/lib/transit/__tests__/transit-service-stops.test.ts`へ、階段を通る区間で`originWalkHasSteps`が`true`になるテストを先に書き、REDを確認してから実装する。
- [x] 3.2 `src/lib/transit/route-result-model.ts`の`RouteResultData`と`RouteResultViewModel`へ階段の有無を足し、`createRouteResultViewModel`が引き継ぐことを`src/lib/transit/__tests__/route-result-model.test.ts`へテストを先に書き、REDを確認してから実装する。

## 4. 結果画面の警告

- [x] 4.1 `src/components/features/WalkDistance.tsx`へ`StepsWarning`を足し、`badge badge-warning`に`階段あり`を表示する。`src/components/features/__tests__/IntegratedRouteDisplay.test.tsx`へ、階段ありの区間にだけバッジが出て、文字を含むことをテストしてから使う。
- [x] 4.2 `src/components/features/IntegratedRouteDisplay.tsx`の`WalkLink`へ`containsSteps`を渡し、徒歩距離と「バス停から遠い」と同じ行へ`StepsWarning`を置く。`src/components/features/RouteSearchResults.tsx`から`originWalkHasSteps`と`destinationWalkHasSteps`を渡す。`src/components/features/__tests__/IntegratedRouteDisplay.test.tsx`へ、階段ありの区間だけにバッジが出る、階段なしの区間には出ない、階段ありかつ500m超では2つのバッジが並ぶ、テストを先に書き、REDを確認してから実装する。

## 5. 統合確認

- [x] 5.1 `npm run test`で単体とサーバーの全テストが通ることを確認する。
- [x] 5.2 `npx tsc --noEmit --incremental false`と`npm run lint`で、新しいエラーと警告が出ないことを確認する。
- [x] 5.3 開発サーバーで階段を通る経路を検索し、結果ページの「徒歩で移動(Googleマップ)」の直下に`階段あり`が出ることを確認する。`/api/transit`の応答に`originWalkHasSteps`または`destinationWalkHasSteps`が入ることも同じ操作で確認する。

## Workflow follow-up

- プロジェクトのレビュー要件を満たした後、変更をアーカイブする。
- artifactを再生成した結果の`steps`の件数と、確認に使った経路を記録する。
- `chore: prepare v<版>`の際に`docs/reference/releases/`へ、階段の警告と、artifact v2の再生成が必要な利用者向けの変更を書く。
