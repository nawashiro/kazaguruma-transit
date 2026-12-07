# Tasks

## 1. 判定の基準値

- [x] 1.1 `src/lib/transit/transit-params.ts` へ、徒歩の提案を出す節約時間の下限（5分）を、意味の分かる名前で追加する。既存の上限 `MAX_WALK_TO_STOP_METERS` をそのまま使うことをコメントで示す。`src/lib/transit/__tests__/transit-params.test.ts` に値を固定するテストを足し、`npm run test:unit -- transit-params` が通ることを確かめる。

## 2. 徒歩の提案の判定

- [x] 2.1 `src/lib/transit/__tests__/direct-walk.test.ts` を先に書き、赤になることを確かめる。徒歩距離750メートルちょうどで表示し、751メートルで表示しないこと。節約が5分ちょうどで表示し、4分で表示しないこと。徒歩時間の端数を切り上げて比べること。徒歩距離0メートルで表示しないこと。バスが徒歩より早い場合に表示しないことを、表駆動で固定する。
- [x] 2.2 `src/lib/transit/direct-walk.ts` を実装し、2.1のテストを緑にする。入力を徒歩距離と徒歩所要時間とバスの所要時間、出力を提案の有無と表示する分数と距離とする純関数にする。歩行速度は `TRANSIT_PARAMS.WALKING_SPEED_KM_MIN` を使う。`npm run test:unit -- direct-walk` が通ることを確かめる。

## 3. 経路検索での計測と受け渡し

- [x] 3.1 `src/lib/transit/__tests__/transit-service-stops.test.ts` に、直徒歩の距離と階段・坂の有無が結果へ載るテストを足す。出発地と目的地の間の徒歩距離を、停留所までの徒歩と同じ探索から読むこと。目的地が徒歩ネットワークへ接続できないときに、経路の結果を壊さないことを固定する。赤を確かめる。
- [x] 3.2 `src/lib/transit/transit-service.ts` で、`prepareWalkSearch` の結果に `walkLeg` を1回適用して直徒歩を測り、`RouteSearchOutcome` に距離・階段・坂を載せる。階段の重みは停留所候補の選択と同じ優先条件の値を使う。3.1を緑にし、`npm run test:server -- transit-service-stops` が通ることを確かめる。
- [x] 3.3 `src/types/core.ts` の `RouteResponse` と `src/lib/transit/route-result-model.ts` の `RouteResultData` に、直徒歩の距離・階段・坂を省略可能な項目として足す。`src/lib/transit/__tests__/route-result-model.test.ts` に、値があるときに引き継ぎ、無いときに項目を持たないことを足して赤を確かめたうえで実装し、緑にする。
- [x] 3.4 `src/lib/transit/transit-service.ts` の `findRoute` で、直徒歩の値を応答へ載せる。既存の経路APIの形式が変わらないことを `npm run test:server` で確かめる。

## 4. 結果モデルでの判定と受け渡し

- [x] 4.1 `src/lib/transit/__tests__/route-result-model.test.ts` に、`Journey.duration` を所要時間として引き継ぐこと、経路がないときは所要時間を持たないことを足して赤を確かめる。`RouteResultViewModel` と `createRouteResultViewModel` に所要時間を足して緑にする。
- [x] 4.2 `src/lib/transit/__tests__/search-routes.test.ts` に、経路がある検索で徒歩の提案の判定結果が結果に含まれ、経路がない検索と停留所まで遠すぎる検索では含まれないことを足して赤を確かめる。`src/lib/transit/search-routes.ts` で 2.2 の判定を呼び、`RouteSearchResult` の成功時の値に提案を足して緑にする。
- [x] 4.3 `npm run test:unit` と `npm run test:server` を通し、既存の検索経路のテストが壊れていないことを確かめる。

## 5. カードの共通化

- [x] 5.1 `src/components/ui/NoticeCard.tsx` を作り、トップページの `Announcement` から枠・見出し・アイコンの組を移す。見出しは `card-title` に `flex` と `gap-0` を付け、アイコンを `aria-hidden` にする。`Announcement` は `NoticeCard` を使う形へ変える。
- [x] 5.2 `src/app/__tests__/page.test.tsx` のお知らせのテストがそのまま通ることを確かめる。あわせて `npm run test:unit -- card-title-style-contract span-structure-contract` を通し、`card-title` の出現数と体裁の契約が保たれていることを確かめる。

## 6. 徒歩の提案の表示

- [x] 6.1 `src/components/features/__tests__/DirectWalkNotice.test.tsx` を先に書いて赤を確かめる。`目的地まで徒歩で約23分・約740mです。` と `バスを待つより早く着くかもしれません。` を表示すること。階段のときだけ `階段` のバッジと説明文、坂のときだけ `坂道` のバッジと説明文を、リンクより上に表示すること。Googleマップの徒歩リンクが新しいタブで開くこと。見出しの `h2` とカードの枠を持ち、アイコンを読み上げないことを固定する。
- [x] 6.2 `src/components/features/DirectWalkNotice.tsx` を `NoticeCard` と既存の `StepsWarning`・`SlopeWarning` で実装し、6.1を緑にする。
- [x] 6.3 `src/components/features/__tests__/RouteSearchResults.test.tsx` に、提案があるときに経路図の `ol` より前へカードが現れること、提案がないときに表示しないこと、提案があっても経路本文とPDF・カレンダーの操作が残ることを足して赤を確かめる。`RouteSearchResults` で `DirectWalkNotice` を経路図の直前に置いて緑にする。

## 7. 通しの確認

- [x] 7.1 `npm run typecheck` と `npm run lint` を通す。
- [x] 7.2 `npm run test` を通し、既存の契約テストを含めて全て緑であることを確かめる。
- [x] 7.3 実際の結果URLを開き、徒歩の提案が出る区間と出ない区間を1つずつ確かめる。提案のある区間で、経路本文・時刻・地図リンク・PDFとカレンダーの操作が読めること、狭い画面幅でもカードが崩れないことを目視する。
- [x] 7.4 `openspec validate suggest-direct-walk --strict` を通す。

## Workflow follow-up

- 変更を仕様へ反映し、アーカイブする。
- アーカイブ後に `route-search-results` の仕様へ要件が増えていることを確かめる。
