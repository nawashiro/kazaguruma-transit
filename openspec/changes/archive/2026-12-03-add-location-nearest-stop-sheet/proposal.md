# Proposal

## Why

場所詳細を開いた来訪者は、その施設へバスで来るために使う最寄りのバス停を知らない。徒歩距離と道のりの障害は経路検索の結果ページに一度だけ示され、詳細ページには残らない。バスを降りたあと施設まで歩く人は、その道を手元の紙で持てない。

## What Changes

- 場所詳細の基本情報の後に「最寄りのバス停」を加える。行はバス停名、徒歩距離、道のりの障害（階段・坂道）、徒歩経路を開くGoogleマップのリンクとする。
- 徒歩距離と道のりの障害は、結果ページと同じ判定と同じ文言を使う。表示のたびにサーバー内の停留所データと徒歩ネットワークから、徒歩距離の最も短い停留所を選ぶ。
- 「印刷する」ボタンを加える。A4縦1ページのPDFに、施設名、停留所名、徒歩距離、道のりの障害、停留所から施設までの徒歩経路の地図、地図の帰属を組む。
- 印刷用PDFは既存のPDF生成と同じくサーバーのAPIで組んでダウンロードさせる。地図を描けないときはPDFを返さず、エラーを返す。
- 場所詳細の外部取得禁止は変えない。最寄りバス停の算出にはサーバー内の停留所データと徒歩ネットワークだけを使う。

## Capabilities

### New Capabilities

- `location-nearest-stop`: 場所詳細に、最寄りのバス停、徒歩距離、道のりの障害、徒歩経路のリンクを表示する。
- `printed-location-access-sheet`: 最寄りのバス停から施設までの徒歩経路を、A4縦1ページの紙面で出力する。

### Modified Capabilities

- `location-ui`: 最寄りバス停の行、警告バッジ、操作の見た目と並び順を加える。
- `location-catalog`: 「実行時の外部取得をしない」の範囲を、外部の取得元への要求の禁止とし、サーバー内の停留所データと徒歩ネットワークの利用を認める。

## Impact

- 追加: `src/lib/location/location-access.ts`（停留所の選択と徒歩経路の測定）、`src/components/features/LocationAccessSection.tsx`（欄）、`src/components/features/LocationAccessSheetExport.tsx`（印刷する操作）、`src/lib/pdf/location-sheet.ts`（紙面）、`src/app/api/pdf/location-access/route.ts`（PDF生成の呼び出し先）。
- 変更: `src/app/locations/location-detail/[id]/page.tsx`（欄の組み込み）、`src/lib/pdf/route-sheet.ts`（組版関数の共有）、`src/lib/pdf/request.ts` または隣接する型（紙面の要求）、`src/lib/pdf/ruby.ts`（固定の文言の読み）。
- 検査: 場所詳細ページの各検査、`src/lib/pdf/__tests__/`、`src/app/api/__tests__/`、徒歩測定の単体検査。
- 変えない: 経路検索結果のPDF（2ページの紙面）、経路検索の入力と結果、写真の帰属、車いす情報、既存のページの並び。
