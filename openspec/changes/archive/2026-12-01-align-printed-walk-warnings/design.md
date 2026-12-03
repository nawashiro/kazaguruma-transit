# Design

## Context

紙面の1ページ目は、`src/lib/pdf/route-sheet.ts`の`buildTimelineRows`が`TimelineRow.details`に文字列を積み、`drawTimeline`がそれを`paragraph`で折り返して組む。徒歩区間の注記は`walkLabel`が`徒歩535m・階段あり`の1行にまとめている。行は`title`と`details`の文字列だけを持ち、部品の種類を持たない。

Webの結果ページは`WalkLink`が4行を`flex-col`で積む。距離と`WalkWarning`の行、`StepsWarning`の行、`SlopeWarning`の行で、警告は`badge`の枠と文字で示す。文言は`WALK_WARNING_LABEL`、`STEPS_WARNING`、`SLOPE_WARNING`が持ち、遠さの判定は`walkAccessLevel`が持つ。階段と坂の文言は`WalkDistance.tsx`にあり、同ファイルは`"use client"`を持たないがReactの要素を返すため、PDFの組版からそのまま読み込むと`server-only`の経路にUIの依存が混ざる。

紙面は14pt・行送り1.7で、`GAP_AFTER_ROW`が14ptある。本文の列の幅は459.28ptで、14ptの和文は1行に約32字入る。階段の説明文は18字、坂の説明文は21字で、どちらも枠付きの語と同じ行に収まる。警告1件が1行23.8ptなら、両端で4件増えても約95ptの増分になる。

現在の最長の組み合わせ（乗換1回・メモ2行・折り返す地名・両端に階段と坂）を組むと、1ページ目の文字の下端は607.1ptで、余白の線817.9ptまで210.8pt残る。増分の95ptを足しても収まる見込みである（`data/state/cache/fonts`のフォントがある環境で測った）。

## Goals / Non-Goals

**Goals:**

- 紙面の徒歩区間の並びと文言を、Webの`WalkLink`と同じにする。
- 遠さの判定と警告の文言を、Webと紙面で1つの定義から取る。
- 警告が増えても1ページ目の版面に収める。

**Non-Goals:**

- Webの`WalkLink`が持つ「徒歩で移動(Googleマップ)」のリンクを紙面に置かない。紙はリンクを辿れず、2ページ目の地図が代替になる。
- `badge`の色を紙面へ持ち込まない。紙面は`DeviceGray`だけで組む既存の要求に従う。
- 経路API、徒歩ネットワーク、警告のしきい値を変えない。

## Decisions

### 警告の文言を`src/lib/transit`へ移す

`STEPS_WARNING`と`SLOPE_WARNING`を`src/components/features/WalkDistance.tsx`から`src/lib/transit/walk-access-level.ts`へ移す。`WALK_WARNING_LABEL`と`walkAccessLevel`が既にそこにあり、Webと紙面の両方が読む。`WalkDistance.tsx`は再輸出せず、import元を書き換える。

代替として、PDF側に文言を書き写す案と、`WalkDistance.tsx`から直接importする案を検討した。書き写すと文言が2箇所に分かれて片方だけ直る事故が起きる。`WalkDistance.tsx`からのimportは、Reactの要素を返すモジュールをPDFの組版へ引き込むため、サーバー側の依存が濁る。定数だけを`src/lib/transit`へ置くのが最小である。

### `details`を文字列の配列から部品の配列へ変える

いまの`TimelineRow.details`は`readonly string[]`で、`drawTimeline`は各要素を同じ`paragraph`で組む。警告は文字の上に行の区切りと枠が要るため、文字列では表せない。

`details`を`readonly DetailBlock[]`に変え、`{ kind: "text", text }`と`{ kind: "warning", badge, description }`の2種類を持つ。`measureRows`と`drawTimeline`は種類ごとに高さと描き方を分ける。Webの`WalkLink`の並び（距離の行、階段の行、坂の行）は`buildTimelineRows`がこの順で積む。

代替として、`details`を文字列のままにして警告だけ別の欄（`warnings`）へ置く案を検討した。行の高さを測る`measureRows`が2つの欄を見る形になり、並びの順を保証する場所が2つに分かれる。部品の配列にすると、測ると描くが同じ配列をたどる。

### 警告の行を、文字だけでなく枠でも示す

紙面は色相を持てないため、Webの`badge-warning`の色を再現できない。`printed-route-sheet`は「色ではなく濃淡で区別する」と定めている。警告の語を0.5ptの黒枠で囲み、本文と同じ14pt・太字で組む。枠は文字の幅に合わせて引き、説明文は枠の外に続ける。

代替として、警告を太字だけにする案を検討した。メモや路線名も太字になりうるため、警告との区別がつかない。枠は`doc.rect`で描けるため、画像や色を要さない。

### ルビの辞書に警告の語を足す

`RUBY_READINGS`へ`遠い: "とおい"`、`坂道: "さかみち"`、`停: "てい"`を加える。`階段`と`勾配`は既にある。`バス停`は`停`の1字だけに振る。`rubySegments`は長い語から照合するため、`バス停`を1語で登録すると`ばすてい`と全部に振ってしまう。`バス`はカタカナで読みを要さない。

### 遠さの行を、距離と警告の語で組む

Webは`(バス停から遠い) 537m`の順に読ませる。紙面も同じ順にし、警告の語を先、距離を後に置く。`walkAccessLevel`が`near`を返すときは警告を積まず、距離だけを組む。

## Risks / Trade-offs

- [警告の追加で1ページ目が溢れる] → 最長の組み合わせの検査を、両端に遠さと階段と坂を付けた形へ強めた。実測では行送り1.7と14ptを保ったまま、`GAP_AFTER_ROW`を14ptから6ptへ詰めて収めた。文字の大きさと行送りは動かさず、行間だけを縮めた。
- [文言の移動でWebの表示が変わる] → `STEPS_WARNING`と`SLOPE_WARNING`は値も型も変えずに移動する。`WalkDistance.tsx`の再輸出を残さないため、import元の書き換え漏れは`npx tsc --noEmit`が捕まえる。
- [ルビの増加で行の高さが変わる] → `needsHeadroom`は読みを持つ語がある行にだけ帯を空ける。`rubyHeadroom`の値は変えないため、ルビの位置は既存の検査のまま通る。
- [`停`の1字ルビが不自然に見える] → `バス停`の`停`にだけ振るのは、`ばすてい`と全部に振るより読みの帯が短くて済む。不自然なら`バス停`を辞書から外し、`バス停から遠い`を素の文字にする判断を実装時に残す。

## Migration Plan

紙面の体裁だけの変更で、保存したデータとAPIの形は変えない。既存のPDFは再生成しない。ロールバックは`route-sheet.ts`と`ruby.ts`の変更を戻すだけで足りる。

## Open Questions

なし。
