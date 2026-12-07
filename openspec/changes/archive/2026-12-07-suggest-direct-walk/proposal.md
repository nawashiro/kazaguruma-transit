# Proposal

## Why

風ぐるまは循環の経路が長く、近距離ではバスを待って乗るより、そのまま歩いたほうが早く着く場合がある。実データで経路の見つかった検索を無作為に試すと、徒歩750メートル以内でバスより5分以上早い例が約8%あり、節約の中央値は16分だった。結果ページはバス経路だけを示すため、利用者はこの選択肢に気づかない。

## What Changes

- 経路検索結果ページの経路本文より上に、徒歩の提案を1ブロック表示する。体裁はトップの「運営からのお知らせ」と同じカードとする。
- 表示条件は、出発地から目的地までの直徒歩距離が750メートル以下で、バスのドアツードア所要時間から徒歩時間を引いた差が5分以上あることとする。
- 徒歩時間は歩行速度2km/hで求め、分未満は切り上げる。距離はメートルの整数で示す。
- 徒歩経路が階段または勾配8%超の坂を通るときは、既存の徒歩区間の警告と同じ文言で注記する。
- 徒歩の経路を開くGoogleマップのリンクを添える。
- 提案の有無はサーバー描画時に確定する。ブラウザからの再取得や外部要求を伴わない。
- カードの体裁を共通部品へ切り出し、「運営からのお知らせ」と徒歩の提案で共用する。
- 経路が見つからない場合、停留所まで遠すぎる場合、直徒歩の距離を測れない場合は表示しない。これらの場合の徒歩案内は今回の範囲外とする。
- PDFとカレンダーの出力は変えない。紙面の仕様は `printed-route-sheet` と `printed-route-map` が持つ。

## Capabilities

### New Capabilities

（なし）

### Modified Capabilities

- `route-search-results`: 結果ページに徒歩の提案を表示する要件を追加し、表示条件、文言、階段と坂の注記、見出しの構造、表示しない場合を定める。

## Impact

- 判定と計測: `src/lib/transit/transit-params.ts`、`src/lib/transit/direct-walk.ts`（新規）、`src/lib/transit/transit-service.ts`
- 結果モデルと応答: `src/lib/transit/route-result-model.ts`、`src/types/core.ts`。経路APIの応答には省略可能な項目を足すだけで、既存の項目と形式は変えない。
- 表示: `src/components/ui/NoticeCard.tsx`（新規）、`src/components/features/DirectWalkNotice.tsx`（新規）、`src/components/features/Announcement.tsx`、`src/components/features/RouteSearchResults.tsx`
- テスト: 判定の純関数、経路検索、結果モデル、結果ページ、カードの体裁を固定している既存の契約テスト
