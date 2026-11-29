# Design

## Context

結果ページの徒歩区間の警告は、`src/components/features/WalkDistance.tsx`の`StepsWarning`と`SlopeWarning`が`badge badge-lg whitespace-nowrap badge-warning`の1つの`span`を返し、`IntegratedRouteDisplay.tsx`の`WalkLink`が`<p className="text-base">`で包んで1行ずつ積む。行の順序は距離の行、階段の行、坂の行である。`RoutePdfExport.tsx`は`IntegratedRouteDisplay`を使わないため、この変更の影響を受けない。

Issue #162 は「(坂道) この道には勾配8%を超える坂があります。」を求める。既存の仕様`route-search-results`は`(バス停から遠い) 537m`のように括弧でバッジを表し、警告の文字を含むことだけを定める。文言そのものは定めていない。

## Goals / Non-Goals

**Goals:**

- バッジは障害の種別を短く示し、説明文が何があるかを1文で伝える。
- 画面幅と文字拡大のどちらでも、バッジは折り返さず説明文だけが折り返す。
- 既存の行の順序、色、フォントサイズ、警告の有無の判定を変えない。

**Non-Goals:**

- 警告の種別の追加や、勾配の数値の表示。
- バッジを文全体へ広げる装飾。
- PDFの経路票の変更。

## Decisions

### バッジと説明文を同じ行に並べる

`WalkLink`の各警告の行を`flex items-center gap-2`の`p`にし、バッジの`span`と説明文の`span`を子に置く。バッジは`shrink-0 whitespace-nowrap`で幅を保ち、説明文には折り返しを許す。説明文は`text-base`で16px以上を保つ。

`flex-wrap`を付ける案は採らない。360px幅で試すと、説明文が先に幅を取り、バッジが次の行へ落ちる。バッジと説明文を同じ行に並べる要求に反する。`shrink-0`だけでは足りず、行の折り返しを外す必要がある。

文全体を1つのバッジに入れる案は採らない。`badge-lg`のバッジは幅`40rem`でも折り返さずに収まる長さを前提にしており、40字を超える文を入れると画面幅で折り返すか、文字がはみ出す。文をバッジの下の行に分ける案も採らない。警告が3行になり、階段と坂が同時に出ると徒歩区間が縦に伸びる。

### 文言を仕様と定数の両方に置く

バッジは「階段」「坂道」、説明は「この道には1つ以上の階段があります。」「この道には勾配8%を超える坂があります。」とする。「階段あり」を「階段」に短くするのは、同じ行の説明文が「あります」を含むためである。説明文には文末の句点を含める。

文言は`WalkDistance.tsx`の`STEPS_WARNING`と`SLOPE_WARNING`の定数にまとめ、バッジと説明を別の項目として持つ。画面とテストが同じ値を使う。

### `aria`は付け足さない

バッジと説明文はどちらも可視の文字であり、読み上げでは続けて読まれる。`aria-label`で上書きせず、`aria-hidden`も付けない。新しい`role`も足さない。

## Risks / Trade-offs

- [行が横に長くなる] 説明文が折り返すため、狭い画面では階段の行が2行分の高さになる。→ バッジは折り返さないため、種別は常に読める。説明文の折り返しは許容する。
- [文言が仕様と実装でずれる] → 仕様のシナリオに文言を書き、テストで同じ文字列を確かめる。
- [既存のテストが文言に依存している] `IntegratedRouteDisplay.test.tsx`と`RouteSearchResults.test.tsx`が「階段あり」「勾配8%超の坂あり」を直接探す。→ 実装と同じ変更で期待値も新しい文言へそろえる。

## Migration Plan

不要。artifactとAPIの契約は変えず、表示の文言だけを変える。ロールバックは`WalkDistance.tsx`と`IntegratedRouteDisplay.tsx`を戻す。
