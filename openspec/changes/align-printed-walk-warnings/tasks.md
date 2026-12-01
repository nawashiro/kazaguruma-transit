# Tasks

## 1. 警告の文言と並びの契約を、先に検査へ落とす

- [x] 1.1 `src/lib/pdf/__tests__/route-sheet.test.ts` の「徒歩距離と階段の警告を文字で示す」を、`徒歩320m・階段あり`の1行ではなく、`階段`と`この道には1つ以上の階段があります。`、`坂道`と`この道には勾配8%を超える坂があります。`が別の行で出ることを見る検査へ書き換え、現状の実装で落ちることを `npm run test:unit -- --testPathPattern "pdf/__tests__/route-sheet"` で確かめる
- [x] 1.2 同じファイルに、535mの区間で`バス停から遠い`と`535m`が同じ行に出る検査を足し、落ちることを確かめる
- [x] 1.3 同じファイルに、500mちょうどでは`バス停から遠い`を出さず`500m`だけを出し、501mでは出す検査を足し、落ちることを確かめる
- [x] 1.4 同じファイルに、徒歩距離が分からず階段を通る区間で、`階段`の行だけが出て距離の行と`バス停から遠い`が出ない検査を足し、落ちることを確かめる
- [x] 1.5 同じファイルの「最長の組み合わせでも文字を余白の内側に収める」に、両端の徒歩区間へ`バス停から遠い`と階段と坂をすべて付けた要求を加え、落ちるか、通るかを確かめる
- [x] 1.6 同じファイルに、警告の語のルビとして`とおい`・`さかみち`・`かいだん`が出る検査を足し、落ちることを確かめる
- [x] 1.7 `src/components/features/__tests__/RoutePdfExport.test.tsx` に、535mの要求を送っても`バス停から遠い`を送信本文へ入れず、距離だけを送る検査を足し、現状の実装で通ることを確かめる

## 2. 警告の文言を、Webと紙面で共有する

- [x] 2.1 `STEPS_WARNING`と`SLOPE_WARNING`を`src/components/features/WalkDistance.tsx`から`src/lib/transit/walk-access-level.ts`へ移し、値と型を変えずに移せたことを `npx tsc --noEmit` で確かめる
- [x] 2.2 `WalkDistance.tsx`のimport元を`@/lib/transit/walk-access-level`へ変え、再輸出を残さずに`src/components/features/__tests__/IntegratedRouteDisplay.test.tsx`が通ることを確かめる

## 3. 遠さの判定と警告の並びを紙面へ入れる

- [x] 3.1 `src/lib/pdf/ruby.ts` の`RUBY_READINGS`へ`遠い`・`坂道`・`停`を加え、手順1.6の検査が通ることを確かめる
- [x] 3.2 `src/lib/pdf/route-sheet.ts` の`TimelineRow.details`を、`text`と`warning`（`badge`と`description`）の部品の配列へ変え、`measureRows`と`drawTimeline`が種類ごとに高さと描き方を分けるようにし、`npx tsc --noEmit`が通ることを確かめる
- [x] 3.3 `walkLabel`を、`walkAccessLevel`と`WALK_WARNING_LABEL`・`STEPS_WARNING`・`SLOPE_WARNING`から部品の配列を組む関数へ置き換え、手順1.1から1.4の検査が通ることを確かめる
- [x] 3.4 警告の語を0.5ptの黒枠で囲み、説明文を枠の外へ続けて組む。枠が文字の幅に収まり、`DeviceGray`のままであることを、`src/lib/pdf/__tests__/route-sheet.test.ts`の色空間の検査と、1ページ目の文字が余白の内側にある検査で確かめる
- [x] 3.5 警告をすべて含む最長の組み合わせで1ページ目の文字の下端が余白の内側に収まるよう、`GAP_AFTER_ROW`と行送り1.7を保ったまま組版を調整し、手順1.5の検査が通ることを確かめる

## 4. 文書と総合の検査

- [x] 4.1 `docs/how-to/printed-pdf.md` の「確認する内容」に、徒歩区間の警告がWebと同じ並びと文言で出ること、500mの境界をWebと同じに扱うことを加え、記述どおりのコマンド `npm run test:unit -- --testPathPattern "pdf/__tests__"` が通ることを確かめる
- [x] 4.2 `npm run test:unit` と `npx tsc --noEmit` と `npm run lint` を通し、落ちる検査が残っていないことを確かめる
- [x] 4.3 神田和泉町一丁目から科学技術館の経路で`/api/pdf/generate`へ要求を送り、1ページ目に`バス停から遠い`と`535m`、`階段`と説明文が出ることを目で確かめる。神田和泉町一丁目から杏雲堂病院の経路で、`坂道`と説明文が出ることも確かめる

## 5. バッジとメモの欄

- [x] 5.1 `walkBlocks`の遠さの警告を、`text`の部品ではなく`warning`の部品にして、階段と坂と同じ枠で囲む。`route-sheet.test.ts`の「500mを超える徒歩区間に、バス停から遠いの警告を枠付きで示す」で、語が枠で囲まれ、`535m`が枠の右に続くことを確かめる
- [x] 5.2 `memoOf`を行から外し、`memosOf`で乗車・乗換・降車の停留所のメモを集める。`truncateMemo`を1行に切り詰める形へ変え、`route-sheet.test.ts`の「メモの本文を1行に収める」で確かめる
- [x] 5.3 `sheetPage`の行程の下に、`コミュニティによるメモ`の見出し（`H2`）、停留所名の小見出し（`H3`）、本文（`P`）の順で組む。`route-sheet.test.ts`の「停留所のメモを、行程の下の独立した欄に組む」と「メモを行程の行の中に置かない」で確かめる
- [x] 5.4 `fittingMemos`で、1ページ目の余白に収まるメモだけを上から選ぶ。`timelineBottom`で行程の下端を組む前に見積もり、最長の組み合わせでも文字が余白の内側に収まることを「最長の組み合わせでも文字を余白の内側に収める」で確かめる
- [x] 5.5 `docs/how-to/printed-pdf.md`の確認項目に、メモが行程の下の独立した欄に出ること、メモの本文が1行であることを加える

## Workflow follow-up

- レビューの要求を満たしたあと、この変更をアーカイブする。
- アーカイブ後に `openspec validate --specs` と紙面の検査が通ることを確かめる。
