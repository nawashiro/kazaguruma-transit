# Proposal

## Why

利用者の書いた停留所ごとの投稿は、Webの見出しとPDFの見出しで「コミュニティによるメモ」と呼び、投稿欄では「メモを投稿してください」と案内している。この語は、投稿が利用者の体験や助言であることを伝えず、書く側にも読む側にも何を書く場所かが伝わりにくい。呼び名を「アドバイス」に統一し、画面、紙面、仕様、文書で同じ語を使う。

## What Changes

- Webの結果ページの見出しを`コミュニティによるアドバイス`に変える。
- PDFの1ページ目の見出しを`コミュニティによるアドバイス`に変える。
- 掲示板の投稿欄の案内を`このバス停での体験など、アドバイスを投稿してください`に変える。
- メモの取得失敗を伝える画面の文言と、取得失敗のログの語をアドバイスにそろえる。
- `route-search-results`、`printed-route-sheet`、`printed-route-map`、`usage-measurement`の仕様文の「メモ」を「アドバイス」にそろえる。要件の意味は変えない。
- `docs/how-to/printed-pdf.md`の見出しの引用と「メモ」をアドバイスにそろえる。
- **BREAKING** なし。画面の文言と仕様文だけを変え、取得、承認、評価、保存の仕組みとデータの形は変えない。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `route-search-results`: 見出しの文言を`コミュニティによるアドバイス`に変え、PDFへ渡す投稿の呼び名をそろえる。
- `printed-route-sheet`: 紙面の見出しの文言を`コミュニティによるアドバイス`に変え、メモの欄の呼び名をアドバイスにそろえる。
- `printed-route-map`: 地図以外のPDFの内容を変えない条件のうち、呼び名をアドバイスにそろえる。
- `usage-measurement`: 自動で表示する投稿の呼び名をアドバイスにそろえる。

## Impact

- `src/components/discussion/BusStopMemo.tsx`: 見出しの文言を変える。
- `src/components/discussion/BusStopDiscussion.tsx`: 投稿欄の案内を変える。
- `src/components/features/RouteResultCommunity.tsx`: 取得失敗の文言とログの語を変える。
- `src/components/features/RouteResultMemo.tsx`、`src/components/features/RouteResultActions.tsx`: コメントの語をそろえる。
- `src/lib/pdf/route-sheet.ts`: 紙面の見出しの定数とコメントを変える。
- `src/components/discussion/__tests__/BusStopMemo.headings.test.tsx`、`src/lib/pdf/__tests__/route-sheet.test.ts`、`src/components/features/__tests__/RouteResultCommunity.test.tsx`、`src/components/features/__tests__/RouteResultActions.test.tsx`: 期待する文言とテスト名を変える。
- `docs/how-to/printed-pdf.md`: 見出しの引用を変える。
- 型名、関数名、変数名（`BusStopMemo`、`memoData`、`MEMO_HEADING`など）は変えない。外部の保存形式とAPIを変えない。
