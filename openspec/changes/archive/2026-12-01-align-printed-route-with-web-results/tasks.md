# Tasks

## 1. 紙面の契約を、先に検査へ落とす

- [x] 1.1 `src/lib/pdf/__tests__/request.test.ts` の `formatSheetTime`・`shiftSheetTime` の期待値を`8時45分`・`9時12分`の形へ書き換え、現状の実装では落ちることを `DATA_STATE_DIR=.jest/state npx jest --testPathPattern "pdf/__tests__/request"` で確かめる
- [x] 1.2 `src/app/api/__tests__/pdf-route-contract.test.ts` の時刻の期待値を同じ表記へ揃え、`npx jest --testPathPattern "pdf-route-contract"` が落ちることを確かめる
- [x] 1.3 `src/lib/pdf/__tests__/route-sheet.test.ts` に、時刻が`9時49分`で出ること、`9:49`で出ないことを検査として加え、落ちることを確かめる
- [x] 1.4 `src/lib/pdf/__tests__/route-sheet.test.ts` に、乗換のある紙面で同じ停留所名が1度だけ出ることと、`待ち15分`が出ることを加え、落ちることを確かめる
- [x] 1.5 `src/lib/pdf/__tests__/route-sheet.test.ts` に、地点表記を受け取らない要求で見出しが`目的地 目的地`にならず、緯度と経度が出ることを加え、落ちることを確かめる
- [x] 1.6 `src/lib/pdf/__tests__/route-sheet.test.ts` に、1ページ目の文字の下端が余白の内側にあることと、2ページ目の帰属の下端が余白の内側にあることを加え、落ちることを確かめる
- [x] 1.7 `src/lib/pdf/__tests__/map-projection.test.ts` に、枠の縦横比と画素の縦横比が一致することを加え、落ちることを確かめる

## 2. 時刻の表記をWebと揃える

- [x] 2.1 `src/lib/pdf/request.ts` の `formatSheetTime` と `shiftSheetTime` を`H時M分`の形へ変え、手順1.1と1.2の検査が通ることを確かめる
- [x] 2.2 分が0のとき`9時0分`になり、読めない時刻が`時刻不明`のままであることを `request.test.ts` の検査で確かめる

## 3. 見出しの組み立てを直す

- [x] 3.1 `src/lib/pdf/route-sheet.ts` から`?? "目的地"`と`?? "出発地"`の埋め草を消し、地名を得られないときは `formatRoutePlaceCoordinates` と同じ表記の緯度と経度を置くよう変え、手順1.5の検査が通ることを確かめる
- [x] 3.2 見出しを部品の配列から組み、空の部品を落とすよう整理し、直通・乗換・経路なしの3通りで見出しが破綻しないことを `route-sheet.test.ts` の検査で確かめる
- [x] 3.3 `formatRoutePlaceCoordinates` を `src/lib/transit/route-place-display.ts` から読み込む形にまとめ、PDFの側に同じ表記の実装を残さないことを `grep -rn "緯度:" src/lib/pdf` が0件であることで確かめる

## 4. 地図の縦横比と版面を直す

- [x] 4.1 `src/lib/pdf/map-projection.ts` の固定値`DEFAULT_MAP_WIDTH`・`DEFAULT_MAP_HEIGHT`を、横幅の基準値と「枠から高さを導く」関数へ置き換え、手順1.7の検査が通ることを確かめる
- [x] 4.2 `src/lib/pdf/route-sheet.ts` の `mapPage` を、見出しを先に組んで実高を測り、残りから地図の高さを決める形へ変え、手順1.6の2ページ目の検査が通ることを確かめる
- [x] 4.3 2枚の地図の見出しの上端と帰属の下端が同じ高さになることを `route-sheet.test.ts` の検査で確かめる
- [x] 4.4 地図の解像度が横1536画素のままであることを `route-sheet.test.ts` で埋め込んだ画像の寸法を読んで確かめる

## 5. 1ページ目を縦のタイムラインへ組み替える

- [x] 5.1 `src/lib/pdf/route-sheet.ts` に、時刻の列・縦線の列・本文の列を固定する組版の関数を足し、`placeRow`と`stopRow`をその上に載せ替え、手順1.3の検査が通ることを確かめる
- [x] 5.2 出発地・乗車・降車・目的地の4種類のノードを、白抜きの丸と黒の丸で描き分け、役割の語を本文の列の先頭に置き、`route-sheet.test.ts` で役割の語とノードの位置が行ごとに揃うことを確かめる
- [x] 5.3 乗換の行を`ここで乗り換え`と`待ちN分`で組み、乗換の停留所名を降車の行の1度だけにし、手順1.4の検査が通ることを確かめる
- [x] 5.4 1ページ目の先頭に、日付・出発から到着まで・所要時間・乗換回数の要約を置き、`9時49分 → 10時12分`と`23分`と`乗換1回`が出ることを `route-sheet.test.ts` の検査で確かめる
- [x] 5.5 経路のない紙面では要約の代わりに日付と経路がない旨を置き、所要時間と乗換回数が出ないことを `route-sheet.test.ts` の検査で確かめる
- [x] 5.6 最長の組み合わせ（乗換1回・メモ2行・折り返す地名）で1ページ目の文字の下端が余白の内側に収まることを、`route-sheet.test.ts` に専用の要求を置いて確かめる

## 6. 地点表記と徒歩の注記をPDFまで通す

- [x] 6.1 `src/components/features/RouteResultActions.tsx` の `exportProps` に `originPlace`・`destinationPlace` を足し、型が `RoutePlaceDisplay` のままであることを `npx tsc --noEmit` で確かめる
- [x] 6.2 `src/components/features/RoutePdfExport.tsx` のPropsと送信本文に、地点表記と徒歩の6項目（距離2つ・階段2つ・坂2つ）を足し、`src/components/features/__tests__/RoutePdfExport.test.tsx` に送信本文の項目を検査として加えて通ることを確かめる
- [x] 6.3 `RouteResultActions` が受け取る `RouteResultViewModel` の項目と、`RoutePdfExport` が送る項目の対応を、送り忘れで落ちる形の検査として `RoutePdfExport.test.tsx` に加え、通ることを確かめる
- [x] 6.4 生成したPDFの1ページ目に`徒歩320m・階段あり`が出ることを、要求に徒歩の注記を渡した `route-sheet.test.ts` の検査で確かめる

## 7. 見出しの構造を上げる

- [x] 7.1 1ページ目の題名を`H1`、経路図の区切りを`H2`として`struct()`で宣言し、`route-sheet.test.ts` で`/S /H1`と`/S /H2`が出ることを確かめる
- [x] 7.2 段落がすべて見出しとして扱われないことを、`/S /H1`の出現が1回であることの検査で確かめる

## 8. 本文の文字の大きさを上げる

- [x] 8.1 `src/lib/pdf/route-sheet.ts` の本文を14pt、見出しを20ptへ上げ、行送り1.7を保ち、`route-sheet.test.ts` で本文の最小の文字が14ptであることと見出しがそれより大きいことを確かめる
- [x] 8.2 最長の組み合わせでも1ページ目の最下段が余白の内側に収まることを、既存の検査で確かめる

## 9. 文書と検査の後片付け

- [x] 9.1 `docs/how-to/printed-pdf.md` の「確認する内容」を、時刻の表記、タイムラインの並び、見出しの構造、版面の収まり、画素の縦横比へ直し、記述どおりのコマンド `npm run test:unit -- --testPathPattern "pdf/__tests__"` が通ることを確かめる
- [x] 9.2 `npm run test:unit` と `npx tsc --noEmit` と `npm run lint` を通し、落ちる検査が残っていないことを確かめる
- [x] 9.3 手元で `/api/pdf/generate` に地点表記と徒歩の注記を付けた要求を送り、1ページ目に地名と`徒歩320m・階段あり`が出ること、2ページ目の帰属が余白の内側にあること、地図の縦横比が枠と一致することを目で確かめる

## Workflow follow-up

- レビューの要求を満たしたあと、この変更をアーカイブする。
- アーカイブ後に `openspec validate --specs` と紙面の検査が通ることを確かめる。
