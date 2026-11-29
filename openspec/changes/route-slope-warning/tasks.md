# Tasks

## 0. 前提 ([Issue #165](https://github.com/nawashiro/kazaguruma-transit/issues/165))

- [x] 0.1 `data/state/walk-network.json`の保管が起動時の生成とキャッシュへ移っていることを、`.gitignore`、`package.json`の`prepare-data`と`docs/how-to/prepare-data.md`を読んで確認する。#165が未反映の場合は、この変更の実装を始めず、#165の反映を待つ。

## 1. 標高タイルの取得

- [x] 1.1 `scripts/lib/dem-tile.ts`を新設し、緯度経度からタイル座標と画素位置を求める関数、PNGの画素値を標高へ復号する関数（`x = 2^16 × R + 2^8 × G + B`、`x`が2^23で欠測、2^23超は負値）を書く。`scripts/__tests__/dem-tile.test.ts`へ、ズームレベル15のタイル座標が既知の緯度経度で一致するテスト、256と0の画素値が正しい標高になるテスト、欠測の画素値が`null`になるテスト、負値の画素値が負の標高になるテストを先に書き、REDを確認してから実装する。
- [x] 1.2 同ファイルに、ズームレベル15の`dem5a_png`を読み、値がないときはズームレベル14の`dem_png`で補う取得関数を書く。`dem_png`はズームレベル15を配信せず404を返すため、ズームレベルを下げて同じ位置を読む。取得物は`data/state/cache/dem/`へ置き、30日以内なら再利用する。`scripts/__tests__/dem-tile.test.ts`へ、5mメッシュで値が取れるときに取得を1回だけ行うテスト、5mメッシュが欠測のときにズームレベル14の10mメッシュを読むテスト、取得物が30日以内のときに取得しないテストを先に書き、REDを確認してから実装する。

## 2. 坂エッジの判定

- [x] 2.1 `scripts/lib/slope-extract.ts`を新設し、wayの連続するノードの距離を積み上げて20m以上の窓を作り、窓の両端の標高差が窓の長さの8%を超えるときに窓内のエッジを坂とする関数を書く。`highway=steps`、`tunnel`、`bridge`、全長20m未満のway、標高が取れないエッジは対象外にする。`scripts/__tests__/slope-extract.test.ts`へ、8%超の坂でエッジが坂になるテスト、8%以下ではならないテスト、全長20m未満では判定しないテスト、階段・トンネル・橋を除外するテスト、標高が欠測のエッジを除外して件数を報告するテストを先に書き、REDを確認してから実装する。
- [x] 2.2 同じテストで、窓を1ノードずつずらすと、坂の途中にある短いエッジも坂になることを確認する。エッジ1本の標高差だけで判定すると数百%の値が出ることを、階段状の標高を与えたfixtureで示し、窓の判定がそれを避けることをテストする。
- [x] 2.3 `scripts/update-walk-network.ts`の`updateWalkNetwork`へ標高の取得と坂の判定を足し、`WalkNetworkContents`へ`steep`を渡す。標高タイルは`resolveStatePaths`の`cache`の下へ置き、`osm-artifact-lifecycle`の取得物と同じ30日の再利用にする。`scripts/__tests__/update-walk-network.cli.test.ts`へ、生成の報告に坂エッジの件数が入るテスト、標高タイルの取得に失敗したときに生成が失敗して書き出さないテストを先に書き、REDを確認してから実装する。

## 3. artifact v4

- [x] 3.1 `src/lib/transit/walk-network.ts`で`WALK_NETWORK_VERSION`を4にし、`WalkNetworkArtifact`へ`steep: WalkNetworkEdgeRow[]`を足す。`parseWalkNetwork`が`steep`を必須の配列として読み、両端が`nodes`にあり、組が`edges`に含まれることを検査する。`src/lib/transit/__tests__/walk-network.test.ts`へ、`steep`を持つartifactを受け付けるテスト、`steep`が`edges`にない組を拒否するテスト、`steep`がないartifactを拒否するテスト、`version`が3のartifactを拒否するテストを先に書き、REDを確認してから実装する。
- [x] 3.2 `serializeWalkNetwork`が`steep`を`steps`と同じ規則（1行1要素、`a`、`b`の昇順）で書き出すテストを`src/lib/transit/__tests__/walk-network.test.ts`へ先に書き、REDを確認してから実装する。`src/lib/transit/test-support/walk-network-fixture.ts`の`createGridWalkGraph`へ坂を指定する任意引数を足し、既存のfixtureへ空の`steep`を足して`npm run test:unit -- walk-network`が通ることを確認する。
- [x] 3.3 `scripts/lib/walk-network-build.ts`の`buildWalkNetworkArtifact`が`contents.steep`からartifactの`steep`を作り、IDの昇順に並べるテストを`scripts/__tests__/walk-network-build.test.ts`へ先に書き、REDを確認してから実装する。`walkNetworkDigest`が坂の変更で変わることも同じテストで確認する。

## 4. 探索の坂判定

- [x] 4.1 `buildWalkGraph`が`steep`から`steep: Uint8Array`を作る（有向エッジごと、両方向に同じ値）。`src/lib/transit/__tests__/walk-network.test.ts`へ、坂エッジの両方向が1になり、ほかのエッジが0になるテストを先に書き、REDを確認してから実装する。
- [x] 4.2 `relaxFromSources`で`steepOnPath`を伝播させ、`WalkSearchResult`と`MultiSourceSearchResult`へ返させる。費用と経路の選択は変えない。`src/lib/transit/__tests__/walk-network.test.ts`へ、坂を通る経路で`steepOnPath`が1になるテスト、坂を通らない経路で0になるテスト、坂の有無だけが違う同じ長さの経路で、返る距離と`previous`が坂の有無で変わらないテストを先に書き、REDを確認してから実装する。
- [x] 4.3 `walkLeg`の戻り値へ`containsSteepSlope`を足し、両端が同じノードに接続するときは`false`にする。`src/lib/transit/__tests__/walk-network.test.ts`へ、坂を通る経路で`containsSteepSlope`が真になるテスト、接続区間だけが坂に近いときに偽になるテストを先に書き、REDを確認してから実装する。

## 5. 経路結果への受け渡し

- [x] 5.1 `src/lib/transit/transit-service.ts`の`findConventionalRoute`と`findRouteWithNearbyStops`で、`walkLeg`の`containsSteepSlope`を`RouteSearchOutcome`の`originWalkHasSteepSlope`と`destinationWalkHasSteepSlope`へ渡す。`src/types/core.ts`の`RouteResponse.data`にも2つの任意項目を足す。`src/lib/transit/__tests__/transit-service-stops.test.ts`へ、坂を通る区間で`originWalkHasSteepSlope`が`true`になるテスト、坂を通らない区間で`false`になるテストを先に書き、REDを確認してから実装する。
- [x] 5.2 `src/lib/transit/route-result-model.ts`の`RouteResultData`と`RouteResultViewModel`へ坂の有無を足し、`createRouteResultViewModel`が引き継ぐことを`src/lib/transit/__tests__/route-result-model.test.ts`へテストを先に書き、REDを確認してから実装する。

## 6. 結果画面の警告

- [x] 6.1 `src/components/features/WalkDistance.tsx`へ`SlopeWarning`を足し、`badge badge-warning`に「勾配8%超の坂あり」を表示する。`src/components/features/__tests__/IntegratedRouteDisplay.test.tsx`へ、坂ありの区間にだけバッジが出て、文字を含むことをテストしてから使う。
- [x] 6.2 `src/components/features/IntegratedRouteDisplay.tsx`の`WalkLink`へ`containsSteepSlope`を渡し、階段の警告の次の行へ`SlopeWarning`を置く。`src/components/features/RouteSearchResults.tsx`から`originWalkHasSteepSlope`と`destinationWalkHasSteepSlope`を渡す。`src/components/features/__tests__/IntegratedRouteDisplay.test.tsx`へ、坂ありの区間だけにバッジが出る、階段の下の行に並ぶ、坂なしの区間には出ない、階段と坂と「バス停から遠い」の3つが同時に出る、テストを先に書き、REDを確認してから実装する。

## 7. 出典とドキュメント

- [x] 7.1 `src/lib/license/openDataLicenses.json`へ標高タイルの出典（国土地理院、基盤地図情報 数値標高モデル、地理院タイル一覧へのリンク）を足す。加工しているため「国土地理院の標高タイルを加工して作成」も説明に書く。`src/app/license/__tests__`の既存テストが通ることを確認する。
- [x] 7.2 `docs/how-to/update-walk-network.md`の出典表へ標高タイルの行を足し、「ネットワークの中身」へ`steep`の説明、20mの窓と8%の閾値、階段・トンネル・橋を除外する判断、標高タイルのキャッシュの場所を書く。artifactのversionを4へ直す。記述が実際の出力と一致することを、生成結果の件数と照らして確認する。
- [x] 7.3 `docs/how-to/prepare-data.md`の生成物と取得物の表へ標高タイル（`data/state/cache/dem/`、30日で再利用）を足し、封筒の4項目が`steep`を足しても変わらないことを確認する。

## 8. 統合確認

- [x] 8.1 `npm run prepare-data -- --force`を実行してartifactを作り直し、`steep`が700本から900本、`edges`と`nodes`の件数が再生成前と同じであることを確認する。
- [x] 8.2 `npm run test`、`npx tsc --noEmit --incremental false`、`npm run lint`を通す。
- [x] 8.3 開発サーバーで坂を含む徒歩区間の経路を検索し、結果ページの「徒歩で移動(Googleマップ)」の直下で、階段の警告の次の行に「勾配8%超の坂あり」が出ることを確認する。`/api/transit`の応答に`originWalkHasSteepSlope`または`destinationWalkHasSteepSlope`が入ることも同じ操作で確認する。

## Workflow follow-up

- プロジェクトのレビュー要件を満たした後、変更をアーカイブする。
- `osm-artifact-lifecycle`が`walk-network`のartifact保管の記述を起動時の生成へ変えた。本変更のMODIFIEDはその記述を前提にし、保管の記述を戻さない。
- 生成したartifactの`steep`の件数と、警告の確認に使った経路を記録する。
- 標高タイルが地理院タイル一覧の第2分類（基本測量成果以外）にあり、測量法の承認が要らないことを`docs/how-to/update-walk-network.md`の出典の節へ残す。あわせて、基盤地図情報の生ファイルへ切り替える場合は30条の使用承認が要ることを書く。
- `chore: prepare v<版>`の際に`docs/reference/releases/`へ、坂の警告とartifact v4の再生成が必要なことを書く。
