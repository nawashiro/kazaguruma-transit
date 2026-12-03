# Proposal

## Why

結果ページの「コミュニティによるメモ」は、停留所ごとに青い枠付きのカードで表示している。カードの中では停留所名と「コミュニティによるメモ」の語が同じ行に並び、どちらが見出しなのか読み取れない。同じ語がメモの数だけ繰り返されるため、見出しとしても働いていない。結果ページはカードの多重囲みを避ける方針で、印刷版は既に「見出し、停留所名の小見出し、本文」の3段で組んでいる。Webだけがカードのままになっている。

## What Changes

- 停留所のメモをカードで囲むのをやめ、見出しと本文だけで組む。
- `h2`に`コミュニティによるメモ`を1つ置き、その下に停留所ごとの`h3`と本文を並べる。停留所名はカードの行ではなく`h3`にする。
- メモをまとめた範囲を`section`にし、`h2`の`id`で読み上げ名を付ける。
- 見出しの文字サイズを、既存の節見出しと同じ階層にする。`h2`は20px、`h3`は18pxとし、本文は16px以上を保つ。
- メモが0件のときは、`h2`も`h3`も出さない。読み込み中・取得失敗の表示は変えない。
- ルビの対象は、見出しと本文でこれまでどおりにする。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `route-search-results`: 停留所のメモの見出し構造を要件に加える。カードで囲まず、`h2`「コミュニティによるメモ」、停留所名の`h3`、本文の順に組み、メモがないときは見出しを出さないことを求める。

## Impact

- `src/components/discussion/BusStopMemo.tsx`: カードの枠と停留所名の行を、`section`・`h2`・`h3`・本文へ置き換える。
- `src/components/discussion/__tests__/BusStopMemo.streaming.test.tsx`: 見出しの階層と並びの検査を加える。
- `src/components/features/__tests__/RouteResultCommunity.test.tsx`: メモの位置の検査はそのまま使えるため変更しない。
- `src/lib/pdf/route-sheet.ts`と`openspec/specs/printed-route-sheet/spec.md`: 変更しない。紙面は既に同じ3段で組んでいる。
- 依存パッケージの追加、外部サービスへの問い合わせ、データ取得の変更はない。
