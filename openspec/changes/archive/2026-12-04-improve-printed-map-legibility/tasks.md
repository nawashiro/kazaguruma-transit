# Tasks

## 1. 白の幕を外す

- [x] 1.1 `src/lib/pdf/map-image.ts`のオーバーレイSVGから白の`rect`と`LIGHTEN_OPACITY`を削除し、`map-image.test.ts`の「1チャンネルのグレースケール画像を返す」が通ることを確かめる
- [x] 1.2 `map-image.test.ts`に、幕を重ねた地図と重ねない地図で注記の濃さを比べる検査を足し、手元で両方の画像を作ってインクの明度が下がらないことを確かめる（`sharp`の生画素で比べる）
- [x] 1.3 実経路（九段小学校から科学技術館）のPDFを生成し、地図の注記のコントラストが幕ありの5.8:1から14.7:1相当へ上がることを、2ページ目の画像から測って確かめる

## 2. 表示ズームの下限を外す

- [x] 2.1 `src/lib/pdf/map-projection.ts`の`chooseZoom`から`maximumZoomForSpan`の呼び出しを外し、`fit`だけでズームを決めるよう変更する。`map-projection.test.ts`の「表示範囲の短い辺が、枠の短い辺をズーム19で写した距離を下回らない」を、地点の広がりが枠の9割を占めることを確かめる検査へ書き換える
- [x] 2.2 `maximumZoomForSpan`、`minimumSpanMeters`、`zoomForSpan`の呼び出し元を確かめ、他に使い道が無いため削除する
- [x] 2.3 近距離（100メートル）の2地点で`chooseZoom`が19を越えることを`map-projection.test.ts`へ足し、`npx jest --selectProjects unit src/lib/pdf/__tests__/map-projection.test.ts`が通ることを確かめる

## 3. 拡大の上限を20に置く

- [x] 3.1 `src/lib/pdf/map-projection.ts`に`MAX_DISPLAY_ZOOM = TILE_MAX_ZOOM + 1`を新設し、`chooseZoom`の`Math.min`へ加える。10メートルしか離れていない2地点で表示ズームが20に止まることを`map-projection.test.ts`へ足す
- [x] 3.2 `map-image.ts`の`stitchTiles`が、表示ズーム20でタイル19を2倍に拡大する経路を通ることを、`map-image.test.ts`の既存の検査（指定した画素数の画像を返す）で確かめる
- [x] 3.3 `src/lib/pdf/__tests__/route-sheet.test.ts`の縮尺と画素寸法に関する既存の検査を実行し、変更した規則に反する検査があれば規則の側へ合わせる（`npx jest --selectProjects unit src/lib/pdf`）

## 4. 実PDFと場所詳細の紙面で確かめる

- [x] 4.1 実経路（九段小学校から科学技術館、麹町ルート）のPDFを生成し、2ページ目の地図の注記が現状（中央値4.6pt・1.35倍）より大きくなり、かつ4倍拡大のにじみが出ていないことを目視で確かめる
- [x] 4.2 `src/app/api/__tests__/location-access-pdf.test.ts`を実行し、場所詳細の紙面が同じ規則で生成されることを確かめる
- [x] 4.3 `npx jest --selectProjects unit --selectProjects server`を通し、`npm run lint`と`npx tsc --noEmit`が通ることを確かめる
