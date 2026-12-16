# Tasks

## 1. 紙面の振る舞いテスト（RED）

- [x] 1.1 `src/lib/pdf/__tests__/route-sheet.test.ts`の「メモの本文を1行に収める」を、直通の経路に長いアドバイスを付けたとき、全文が複数行で載り、省略記号が付かないことを確かめるテストに置き換え、`npx jest src/lib/pdf/__tests__/route-sheet.test.ts`が失敗する（RED）ことを確かめる
- [x] 1.2 同じファイルに、直通の経路へ2つの停留所の長いアドバイスを付けたとき、両方の停留所名と本文が最低1行載り、余りの行が乗降順で先の停留所に配られることを確かめるテストを足し、REDを確かめる
- [x] 1.3 同じファイルに、直通の経路へ1,000文字のアドバイスを付けたとき、文字の下端が余白の内側にあり、省略記号が最後に描いた行だけに付くことを確かめるテストを足し、REDを確かめる
- [x] 1.4 `truncateMemo`の`describe`ブロックを削除し、アドバイスの切り詰めは紙面のテストで確かめる形にそろえ、`npx jest src/lib/pdf/__tests__/route-sheet.test.ts`が失敗する（RED）ことを確かめる

## 2. 段落の最大行数

- [x] 2.1 `src/lib/pdf/__tests__/typography.test.ts`に、`maxLines`を渡すと指定した行数で切り、最後の行に`…`が付くこと、全文が収まるときは`…`が付かないこと、`maxLines`を渡さないときは今までどおり全行を組むことを確かめるテストを足し、`npx jest src/lib/pdf/__tests__/typography.test.ts`が失敗する（RED）ことを確かめる
- [x] 2.2 `src/lib/pdf/typography.ts`の`paragraph`と`paragraphHeight`に任意の`maxLines`を足し、`breakLines`の結果を先頭から切り、最後の行を`…`込みで幅に収まる接頭辞に置き換え、同じテストが通る（GREEN）ことを確かめる
- [x] 2.3 `maxLines`を渡さない既存の呼び出しが変わらないことを、`npx jest src/lib/pdf/__tests__/typography.test.ts src/lib/pdf/__tests__/location-sheet.test.ts`で確かめる

## 3. 経路の紙面の配分

- [x] 3.1 `src/lib/pdf/route-sheet.ts`の`truncateMemo`から文字数上限を外し、空白の正規化だけを残し、`npx jest src/lib/pdf/__tests__/route-sheet.test.ts -t "メモの本文が余白に収まるとき"`が通る（GREEN）ことを確かめる
- [x] 3.2 `fittingMemos`を、各停留所の本文1行分を予約し、余りを乗降順に配り、収まらない本文を実際の行で切る処理に置き換え、1.2と1.3のテストが通る（GREEN）ことを確かめる
- [x] 3.3 停留所名の前の`GAP_AFTER_MEMO_HEADING`を各メモの高さに数え、最後のメモの後の`GAP_BETWEEN_MEMOS`を数えないようにそろえ、`npx jest src/lib/pdf/__tests__/route-sheet.test.ts`が通ることを確かめる
- [x] 3.4 使われなくなった`truncateMemo`と`MEMO_LINE_CHARS`を削除し、`npx jest src/lib/pdf`が通る（GREEN）ことを確かめる

## 4. 統合確認

- [x] 4.1 `npx jest src/lib/pdf`を通し、経路の紙面と場所のアクセス紙面の既存のテストがすべて通ることを確かめる
- [x] 4.2 `npm run typecheck`と`npm run lint`を通し、型と静的検査に問題がないことを確かめる
- [x] 4.3 直通・乗換・最長の3通りでPDFを生成し、1ページ目を開いて、文字が余白の内側にあり、省略記号が実際に切れた行だけに付き、停留所名だけの項目がないことを目視する
- [x] 4.4 `openspec validate fit-printed-advice-to-space --strict`を通し、仕様差分と要件の形式に問題がないことを確かめる

## Workflow follow-up

- レビューを満たしたあと、この変更をアーカイブし、`printed-route-sheet`の主仕様へ反映する。
