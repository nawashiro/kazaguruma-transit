# Tasks

## 1. Webの見出しと投稿欄の文言を変える

- [x] 1.1 `src/components/discussion/__tests__/BusStopMemo.headings.test.tsx`の期待値を`コミュニティによるアドバイス`に変え、テスト名の語もアドバイスにそろえて`npx jest src/components/discussion/__tests__/BusStopMemo.headings.test.tsx`を実行し、失敗する（RED）ことを確かめる
- [x] 1.2 `src/components/discussion/BusStopMemo.tsx`の`h2`の文言を`コミュニティによるアドバイス`に変え、`npx jest src/components/discussion/__tests__/BusStopMemo.headings.test.tsx`が通る（GREEN）ことを確かめる
- [x] 1.3 `src/components/discussion/BusStopDiscussion.tsx`の`placeholder`を`このバス停での体験など、アドバイスを投稿してください`に変え、`npx jest src/components/discussion`が通ることを確かめる

## 2. 紙面の見出しを変える

- [x] 2.1 `src/lib/pdf/__tests__/route-sheet.test.ts`の見出しの期待値を`コミュニティによるアドバイス`に変え、`npx jest src/lib/pdf/__tests__/route-sheet.test.ts`を実行して失敗する（RED）ことを確かめる
- [x] 2.2 `src/lib/pdf/route-sheet.ts`の`MEMO_HEADING`を`コミュニティによるアドバイス`に変え、同じコマンドが通る（GREEN）ことを確かめる。定数名と`memoData`の項目名は変えない

## 3. 取得失敗の文言とコメントの語をそろえる

- [x] 3.1 `src/components/features/RouteResultCommunity.tsx`の`message`を`停留所のアドバイスを表示できません`に変え、`src/components/features/RouteResultMemo.tsx`・`RouteResultActions.tsx`・`RouteResultCommunity.tsx`のコメントとログの「メモ」をアドバイスにそろえ、`npx jest src/components/features`が通ることを確かめる

## 4. 仕様と文書の語をそろえる

- [x] 4.1 `openspec/changes/unify-community-advice-wording/specs/`の4本の差分を確認し、要件名と本文の「メモ」が「アドバイス」に置き換わり、要件の数とシナリオの数が主仕様と同じであることを`openspec validate unify-community-advice-wording --strict`で確かめる
- [x] 4.2 `docs/how-to/printed-pdf.md`の見出しの引用と「メモ」をアドバイスに変え、`grep -rn "コミュニティによるメモ" docs`が空になることを確かめる

## 5. 全体を確かめる

- [x] 5.1 `npx tsc --noEmit`と`npx eslint src/components/discussion src/components/features src/lib/pdf`を実行し、型とリントの指摘がないことを確かめる
- [x] 5.2 `npm run build`を通し、結果ページの見出しとPDFの見出しが`コミュニティによるアドバイス`で出ることを目視で確かめる
- [x] 5.3 `grep -rn "コミュニティによるメモ" src docs`が空になることを確かめる

## Workflow follow-up

- 変更を実装したあと、`openspec-sync-specs` で主仕様へ反映するか、`openspec archive` でアーカイブする。
- アーカイブのあと、`openspec validate --specs --strict`と`git diff openspec/specs`で、要件の数と並びが変わっていないことを確かめる。
