# Design

## Context

呼び名の変更は画面の2か所（結果ページの見出し、掲示板の投稿欄の案内）、紙面の1か所（PDFの見出し）、仕様4本、文書1本に散らばっている。動機はproposal.mdを参照する。

現在の呼び名は次の3系統に分かれる。

- 利用者向けの表示文言: `BusStopMemo.tsx`の`h2`、`route-sheet.ts`の`MEMO_HEADING`、`BusStopDiscussion.tsx`の`placeholder`、`RouteResultCommunity.tsx`の取得失敗の文言。
- 仕様と文書: `route-search-results`、`printed-route-sheet`、`printed-route-map`、`usage-measurement`、`docs/how-to/printed-pdf.md`。
- コードの識別子: `BusStopMemo`、`getBusStopMemoData`、`memoData`、`SheetMemo`、`MEMO_HEADING`、`truncateMemo`。

## Goals / Non-Goals

**Goals:**

- 利用者に見える文字と、仕様・文書の説明文で「メモ」を使わず「アドバイス」にそろえる。
- 仕様の要件の意味、シナリオの数と順、見出し以外の構造を変えない。

**Non-Goals:**

- コードの識別子と`GeneratePdfRequest`の項目名を変えない。プロパティ名の変更はPDF APIの契約とテストの広い書き換えを伴い、表示の呼び名とは独立している。
- 取得、承認、評価、選別の処理を変えない。
- 保存済みデータ、Nostrイベントの形、設定ファイルの項目を変えない。

## Decisions

### 表示文言は定数とJSXの文字列を直接書き換える

見出しの文言は`BusStopMemo.tsx`のJSXと`route-sheet.ts`の`MEMO_HEADING`の2か所にしかない。翻訳用の定数を新しく作らず、それぞれの文字列を`コミュニティによるアドバイス`に書き換える。定数を共有すると、画面と紙面が独立して文言を決められなくなる。

### 識別子は`memo`のまま残す

`MEMO_HEADING`の値だけを変え、定数名は`MEMO_HEADING`のまま残す。コードを読む人は`memoData`が投稿の内容を運ぶことを型から追える。名前を`advice`に変えると、`src/lib/pdf/request.ts`の`memoData`、`src/types/discussion`の型、PDF APIのテストまで連鎖し、表示の変更と無関係な差分が数十か所に広がる。呼び名の統一は、利用者が読む文字と仕様の語で達成する。

### 仕様では要件名と本文を変え、シナリオの見出しは残す

`route-search-results`の`停留所のメモの見出し構造`は要件名を`停留所のアドバイスの見出し構造`に改名し、本文の`コミュニティによるメモ`を`コミュニティによるアドバイス`に置き換える。シナリオの見出しは、`openspec archive`が改名済みのシナリオを差し替える差分を拒むため、原文の見出しを保つ。見出しの語と本文の対応が1対1でない状態は避けたいが、アーカイブが通らない差分を残すほうが害が大きい。`printed-route-sheet`の`1ページ目の版面`と`ルート情報の網羅`も同じ理由で、要件名と本文だけを変える。

### アーカイブ後に要件の並びを確かめる

`openspec archive`は修正した要件をその場に残し、改名した要件は元の位置で名前だけを変える。この変更は改名と修正だけで、追加も削除もしない。アーカイブのあと、`openspec validate --specs --strict`を通し、要件の数と並びが変わっていないことを`git diff`で確かめる。

### テストは期待する文字列だけを変える

`BusStopMemo.headings.test.tsx`、`route-sheet.test.ts`、`RouteResultCommunity.test.tsx`の期待値と、テスト名の語をアドバイスにそろえる。テストの構造、モックの形、確かめる順序は変えない。取得失敗の文言を変えるため、`RouteResultCommunity.test.tsx`が`表示できません`で照合している箇所はそのまま通る。

## Risks / Trade-offs

- [画面と紙面の見出しが将来ずれる] → 文言を共有せず、仕様`route-search-results`と`printed-route-sheet`の両方が同じ文字列を要件に持つ。ずれたら仕様の検査で気づける。
- [仕様のシナリオ見出しに「メモ」が残り、用語が混在して見える] → 要件名と本文、画面、紙面、文書はアドバイスに統一する。残るのはアーカイブの制約による見出しだけで、要件の意味は本文から読める。
- [識別子が`memo`のままなので、コードを読む人が表示名と結びつけにくい] → 表示名を扱う定数とコンポーネントのコメントに、表示はアドバイスであることを残す。名前の変更は別の変更として切り出せる。

## Migration Plan

不要。表示の文字列と仕様文だけを変え、保存データ、設定、APIの契約を持たない。既存の結果URLとPDFの要求はそのまま動く。戻すときは文言の変更を打ち消す。

## Open Questions

なし。
