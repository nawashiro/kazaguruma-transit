# Proposal

## Why

結果ページの徒歩区間の警告は「階段あり」「勾配8%超の坂あり」という名詞句のバッジだけで、何が障害なのかを文で伝えていない。Issue #162 は「(坂道) この道には勾配8%を超える坂があります。」という文を求めている。車いす利用者と歩行に制約のある利用者は、名詞句よりも文の方が何に直面するかを読み取れる。

## What Changes

- 階段の警告を、バッジ「階段」と説明文「この道には1つ以上の階段があります。」の組にする。
- 坂の警告を、バッジ「坂道」と説明文「この道には勾配8%を超える坂があります。」の組にする。
- バッジと説明文は同じ行に並べる。バッジは折り返さず、説明文は折り返してよい。
- 警告の行の位置は変えない。階段は距離の行の次の行、坂は階段の次の行に置く。
- 色だけで伝えないことと、文字の算出フォントサイズを16px未満にしないことを保つ。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `route-search-results`: 徒歩区間の階段と坂の警告を、短いバッジと1文の説明の組として表示する。

## Impact

`src/components/features/WalkDistance.tsx`、`src/components/features/IntegratedRouteDisplay.tsx`、`src/components/features/__tests__/IntegratedRouteDisplay.test.tsx`、`src/components/features/__tests__/RouteSearchResults.test.tsx`、`openspec/specs/route-search-results/spec.md`。

依存パッケージの追加なし。経路APIと徒歩ネットワークのartifactは変えない。実行時に外部へ問い合わせない。
