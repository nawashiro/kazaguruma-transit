# Tasks

## 1. 見出し構造の検査を先に書く

- [x] 1.1 `src/components/discussion/__tests__/BusStopMemo.headings.test.tsx`を作り、`h2`「コミュニティによるメモ」が1つだけ出ることを`getByRole("heading", { level: 2, name: "コミュニティによるメモ" })`で確かめる検査を書き、`npx jest src/components/discussion/__tests__/BusStopMemo.headings.test.tsx`を実行して失敗する（RED）ことを確かめる
- [x] 1.2 同じ検査に、停留所名が`h3`になり、本文が`h3`の次の兄弟として続くことを`getByRole("heading", { level: 3, name: <停留所名> })`と`compareDocumentPosition`で確かめる検査を加え、失敗を確かめる
- [x] 1.3 メモが0件のときに`h2`も`h3`も出ないことを`queryByRole("heading", { name: "コミュニティによるメモ" })`で確かめる検査を加える。この検査は`h2`がまだ無い今は空に通るため、2.1のあとで意味のある検査になることを確かめる

## 2. メモの描画を見出しへ置き換える

- [x] 2.1 `src/components/discussion/BusStopMemo.tsx`のカードの`div`と停留所名の行を、`aria-labelledby`を持つ`section`、`id="community-memo-heading"`の`h2`「コミュニティによるメモ」、停留所名の`h3`、本文の`p`へ置き換え、`npx jest src/components/discussion/__tests__/BusStopMemo.streaming.test.tsx`が通ること（GREEN）を確かめる
- [x] 2.2 `h2`を`text-xl font-bold ruby-text`、`h3`を`text-lg font-medium ruby-text`にして20pxと18pxにし、本文を16px以上に保ったまま`npx jest src/components/discussion src/components/features`が通ることを確かめる
- [x] 2.3 `npx tsc --noEmit`と`npx eslint src/components/discussion/BusStopMemo.tsx src/components/discussion/__tests__/BusStopMemo.streaming.test.tsx`を実行し、型とリントの指摘がないことを確かめる

## 3. 結果ページでの見え方を確かめる

- [x] 3.1 `npx jest src/components/features/__tests__/RouteResultCommunity.test.tsx src/components/features/__tests__/RouteResultActions.test.tsx`を実行し、メモの位置とPDFへの受け渡しが変わっていないことを確かめる
- [x] 3.2 `npm run build`を通し、結果URLを開いてメモが「コミュニティによるメモ」「バス停名」「本文」の順に、枠なしで出ることを目視で確かめる
