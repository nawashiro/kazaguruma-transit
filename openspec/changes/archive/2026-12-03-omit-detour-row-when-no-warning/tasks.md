# Tasks

## 1. Webの「道のり」の行を警告があるときだけ出す

- [x] 1.1 `src/components/features/__tests__/LocationAccessSection.test.tsx`の「障害がないときは、その旨を文字で示す」を、階段も坂も検出しないときに`dt`の「道のり」が無く、欄がバス停・徒歩距離・徒歩経路の3行になることを確かめる検査に改める。文言「階段も勾配8%を超える坂もありません。」を探す断言は削る。実行して赤を確認する。
- [x] 1.2 `src/components/features/LocationAccessSection.tsx`から`NO_OBSTACLE_NOTE`を削り、道のりの行を`hasObstacle`が真のときだけ描く。1.1の検査と、既存の「階段と坂道を結果ページと同じバッジと説明文で示す」が通ることを確認する。
- [x] 1.3 `src/app/locations/location-detail/[id]/__tests__/page.test.tsx`の「4つの行を並べる」を、`accessToStop`に警告を持たせて4行を確かめる検査に改め、警告のない`access`では3行になることを別の検査として足す。実行して通ることを確認する。

## 2. 紙面の「道のり」の欄を警告があるときだけ組む

- [x] 2.1 `src/lib/pdf/__tests__/location-sheet.test.ts`の「障害がないときは、道のりの行にその旨を示す」を、警告のない紙面に「道のり」と「階段も勾配8%を超える坂もありません。」が出ないことを確かめる検査に改める。「施設名、バス停、徒歩距離、道のり、地図の見出し、帰属の順に組む」は、警告を持たせた要求で並びを確かめる検査と、警告のない要求の並びを確かめる検査に分ける。実行して赤を確認する。
- [x] 2.2 `src/lib/pdf/location-sheet.ts`から`NO_OBSTACLE_NOTE`を削り、`contentBlocks`が`warningsOf`の空でないときだけ道のりの欄を返すようにする。`measureBlocks`と本文の組み立ては、欄が無ければ警告を積まないことを確かめ、不要になった分岐だけを整理する。2.1の検査が通ることを確認する。

## 3. 仕様と実装の照合

- [x] 3.1 `npm run test:unit`を実行し、`LocationAccessSection`、`location-sheet`、場所詳細ページの検査を通す。文言と行数に依存する他の検査が落ちたときは、削った文言を探して同じ規則にそろえる。
- [x] 3.2 `openspec validate omit-detour-row-when-no-warning`と`openspec validate omit-detour-row-when-no-warning --strict`を実行し、警告なく通ることを確認する。
- [x] 3.3 ビルド済みの場所詳細を、警告のある施設とない施設で開き、警告のない施設で「道のり」の行が消えること、その紙面に道のりの欄が無いことを確かめる。確かめた内容を作業文書の`verification.md`へ残す。

## Workflow follow-up

- レビューを終えたら、このchangeをarchiveする。
