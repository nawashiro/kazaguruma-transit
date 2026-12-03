# Tasks

## 1. 最寄り停留所の算出

- [x] 1.1 `src/lib/location/location-access.ts`に`loadLocationAccess`を置く。全停留所を読み、`getWalkAccessIndex`で最寄りを選び、750m超なら`null`、それ以外は`walkLeg`で距離・階段・坂・折れ線を測って返す。停留所データを読めないときも`null`を返す。`src/lib/location/__tests__/location-access.test.ts`を先に書き、格子状の試験用徒歩ネットワーク（`createGridWalkGraph`）と偽の停留所一覧で、直線距離と徒歩距離が逆転する場合・上限超・読めない場合の3件が通ることを確かめる。
- [x] 1.2 同じ検査に、選んだ停留所から施設までの`containsSteps`と`containsSteepSlope`が`walkLeg`の結果と一致する場合を足す。`stepsNorthFromColumn`を持つ試験用ネットワークで、階段を通る経路と通らない経路の両方を確かめる。

## 2. 場所詳細の欄

- [x] 2.1 `src/app/locations/location-detail/[id]/__tests__/page.test.tsx`に、「最寄りのバス停」の見出しが基本情報の後・「ここへ行く」の前にあり、バス停・徒歩距離・道のり・徒歩経路の4行を持つことを確かめる検査を足す。`@/lib/location/location-access`をモックして赤を確認する。
- [x] 2.2 `src/components/features/LocationAccessSection.tsx`を作り、`page.tsx`の基本情報の後に組み込む。2.1の検査と、`loadLocationAccess`が`null`のときに欄を出さずページが描けることを確かめる検査が通ることを確認する。
- [x] 2.3 遠さの警告バッジ、階段、坂道のバッジが、`WalkWarning`・`StepsWarning`・`SlopeWarning`と同じ文言と意味色で出ること、警告がないときに「階段も勾配8%を超える坂もありません。」が出ることを検査に足して通す。
- [x] 2.4 徒歩経路のリンクが`generateGoogleMapDirectionLink`のURL（停留所を起点、施設を終点、徒歩）で新しいタブを開き、`sr-only`で新しいタブを伝えることを検査に足して通す。

## 3. 紙面の文字組みの共有

- [x] 3.1 `src/lib/pdf/typography.ts`へ、`route-sheet.ts`の`runsFor`・`widthFunction`・`textWidth`・`drawInlineLine`・`paragraph`・`paragraphHeight`と警告の枠の組版を移す。警告は`x`と`width`を受け取る形にし、`route-sheet.ts`からは今の値（`BODY_X`・`BODY_WIDTH`）を渡す。先に`src/lib/pdf/__tests__/route-sheet.test.ts`を実行し、移動の前後で全件同じ結果になることを確かめる。
- [x] 3.2 `RUBY_READINGS`へ`最寄り`・`印刷`・`障害`・`経路`を足し、`src/lib/pdf/__tests__/ruby.test.ts`に読みが付くことと、施設名と停留所名に読みが付かないことを足して通す。

## 4. 紙面の生成

- [x] 4.1 `src/lib/pdf/location-access-request.ts`に要求の型と`parseLocationAccessSheetRequest`を置く。`src/lib/pdf/__tests__/location-access-request.test.ts`を先に書き、名前の欠落、負の距離、非有限の座標、折れ線の要素の壊れを拒否し、正しい要求を受け付けることを確かめる。
- [x] 4.2 `src/lib/pdf/location-sheet.ts`に`renderLocationAccessSheet`を置き、`src/lib/pdf/__tests__/location-sheet.test.ts`を先に書く。A4縦1ページ、施設名・停留所名・徒歩距離・道のりの障害・地図・帰属の順、乗車時刻や路線名がないこと、`640m`と枠で囲んだ「バス停から遠い」、階段の語と説明文、地図が1チャンネルの階調であることを`pdf-inspect`で確かめ、通す。
- [x] 4.3 折れ線がある場合に実線が描かれ、2点に満たない場合に線が描かれないことを、`renderPrintMap`を偽のタイルで呼ぶ検査で確かめて通す。両端のマーカーが残ることも確かめる。
- [x] 4.4 地図の高さが見出しと帰属の実高を引いた残りになり、帰属の下端が余白の内側に収まることを検査に足して通す。

## 5. 紙面のAPI

- [x] 5.1 `src/app/api/pdf/location-access/route.ts`を`/api/pdf/generate`と同じ骨格で作り、`src/app/api/__tests__/location-access-pdf.test.ts`を先に書く。正しい要求でPDFを返し、`Content-Disposition`にダウンロードのファイル名を入れることを確かめる。
- [x] 5.2 同じ検査に、要求の欠落で400、タイルの失敗と時間切れでPDFを返さず日本語のエラーを返す場合を足して通す。

## 6. 出力の操作

- [x] 6.1 `src/components/features/LocationAccessSheetExport.tsx`を`"use client"`で作り、`RoutePdfExport`と同じ形でPDFをダウンロードさせ、失敗時は欄の中に`alert-error`を出す。`src/components/features/__tests__/LocationAccessSheetExport.test.tsx`を先に書き、`fetch`の宛先・本文、`result_action`の`action=location`、生成中の`aria-busy`と重複送信の抑止、失敗時の文言を確かめて通す。
- [x] 6.2 欄に出力の操作を組み込み、`Button`の`secondary`を使って44pxと16pxを保つことを検査に足して通す。

## 7. 仕様と実装の照合

- [x] 7.1 `npm run test:unit`を実行し、場所詳細の検査、`src/lib/pdf/`の検査、`src/app/api/`の検査を含めてすべて通ることを確認する。予期せぬ失敗が出たときは、`route-sheet.ts`の移動に依存する検査を探す。
- [x] 7.2 `openspec validate add-location-nearest-stop-sheet`と`--strict`を実行し、警告なく通ることを確認する。
- [x] 7.3 ビルドしたアプリで場所詳細を1280 CSS pxと320 CSS pxで開き、欄の行が折り返して崩れず、バッジが1行に収まり、「印刷する」が44px以上であることを要素の矩形で確かめる。ダウンロードしたPDFが1ページで、地図と帰属が余白の内側にあることを開いて確かめる。確かめた値を作業文書の`verification.md`へ残す。

## Workflow follow-up

- レビューを終えたら、このchangeをarchiveする。
