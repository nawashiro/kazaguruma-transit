# Tasks

## 1. 番号の輪郭を1か所に置く

- [x] 1.1 `src/lib/pdf/step-marks.ts` に`stepMarkPath(font, step)`を置き、BIZ UDGothic Boldの字形から数字の輪郭をSVGのパス文字列で返す。24×24の箱の中央に高さ15単位で正規化する。`src/lib/pdf/__tests__/step-marks.test.ts`を新設し、`1`と`4`の輪郭が24×24の箱に収まること、数字ごとに輪郭が変わること、同じ書体と数字で2回呼ぶと同じ文字列を返すことを確かめる。
- [x] 1.2 `stepMarkPath`が受け取った書体の字形を使うことを、`loadPrintFonts`で読んだBIZ UDGothic Boldで確かめるテストを足す。1以上の整数だけを受け付け、0以下と整数でない値では例外にする。例外になることをテストで固定する。

## 2. 番号の丸を描く

- [x] 2.1 `src/lib/pdf/icons.ts`に`stepMarkerSvg(center, path, diameter, size)`を足し、黒い円に白い輪郭を重ねたSVGを返す。`src/lib/pdf/__tests__/icons.test.ts`に、中心が`center`になること、黒地と白の塗りになること、外側の円が直径どおりになることを足して通す。
- [x] 2.2 `src/lib/pdf/icons.ts`に`drawStepMark(doc, path, { x, y, size })`を足し、pdfkitで黒い円と白い輪郭を描く。`icons.test.ts`の`drawOnDocument`で、黒で塗る命令と白で塗る命令が内容ストリームに出ることを確かめる。既存の`drawMarkerGlyph`と円を描く処理を共有し、施設の紙面の見た目が変わらないことを`drawMarkerGlyph`の既存テストで確かめる。

## 3. 地図と見出しの印を番号に切り替える

- [x] 3.1 `src/lib/pdf/map-image.ts`の`startKind`と`endKind`を、地点の種類か番号のどちらかを表す`startMark`と`endMark`へ変える。`renderPrintMap`は番号のときに`stepMarkerSvg`、種類のときに今の`markerGlyphSvg`を使う。`src/lib/pdf/__tests__/map-image.test.ts`で、番号を渡した地図と種類を渡した地図の両方が描けることを確かめる。
- [x] 3.2 `src/lib/pdf/typography.ts`の`InlineGlyph`を、地点の種類か番号の合併型にする。番号のときは`stepMarkPath`の輪郭を`drawStepMark`で置き、印の幅と折り返しの計算は`HEADING_GLYPH_WIDTH`のままにする。`src/lib/pdf/__tests__/`の見出しを組むテストで、番号の印を渡した見出しが本文の下限より小さい文字を増やさずに組めることを確かめる。
- [x] 3.3 `src/lib/pdf/route-sheet.ts`の`planMapPage`で、2ページ目に描く地点に旅程の順の番号を割り振る。各節の始点と終点へ続きの番号を渡し、片方の区間だけを描くときは1から数え直す。見出しの`glyphs`にも同じ番号を渡す。読み上げ名に番号と地名を入れる。`src/lib/pdf/__tests__/route-sheet.test.ts`の「上下2枚の地図の見出しに、役割の語ではなく印と地名を組む」を、見出しの文字に`1`から`4`が入り、地名が残ることを確かめる形へ書き換える。地図の読み上げ名に番号と地名が入ることも同じテストで確かめる。
- [x] 3.4 `src/lib/pdf/route-sheet.test.ts`に、片方の徒歩区間だけ座標があるPDFで、その区間の見出しが`1`と`2`になることを足す。地図の番号は見出しの文字と画像の枚数で確かめ、地図の画素は調べない。

## 4. 施設の紙面が今のままであることを確かめる

- [x] 4.1 `src/lib/pdf/location-sheet.ts`の`locationSheetMapInput`が`startMark`と`endMark`に`{ kind: "stop" }`と`{ kind: "place" }`を返すように直す。`src/lib/pdf/__tests__/location-sheet.test.ts`の「停留所を起点、施設を終点にして、折れ線をそのまま渡す」を新しい項目名へ合わせ、施設の紙面の地図がバスとピンで描かれることを確かめる。

## 5. 統合の確認

- [x] 5.1 経路のあるPDFを実際に組み、2ページ目の見出しと地図のマーカーを目で確かめる。数字が16画素以上あり、黒い丸の中の白い数字として読めることを、生成したPDFの画像で確認する。読めなければ数字の高さの比率を上げる。
- [x] 5.2 `npm run lint`、`npm run typecheck`、`npm run test:unit`を通す。`openspec validate number-printed-route-map-steps --strict`が通ることを確かめる。

## Workflow follow-up

- 仕様への反映と `openspec archive` は、実装のレビュー後に作業者が行う。
