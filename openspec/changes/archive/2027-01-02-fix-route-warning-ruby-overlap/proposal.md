# Proposal

## Why

経路検索結果の徒歩区間で、「バス停から遠い」「階段」「坂道」の警告バッジに付くルビの注釈が、直前の徒歩リンクや距離の行に重なっている。既存の`route-search-results`は「ルビの注釈が前後の行と重なってはならない」と定めており、現在の実装がその要件を満たしていない。

## What Changes

- 経路結果の徒歩リンク内で、警告バッジを含む行（「バス停から遠い」「階段」「坂道」）に、ルビ表示が有効なときだけ上側の余白を確保する。
- 徒歩リンク、徒歩距離、地点名、トイレリンクの通常の行間は詰めたまま保つ。
- バッジの高さ・余白・見た目、ルビ注釈の位置、他の画面のバッジは変えない。
- 徒歩の提案カードや最寄りのバス停など、すでに十分な余白がある箇所には手を入れない。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

なし。既存の`route-search-results`の「徒歩区間と地点の行間」に実装を合わせるもので、仕様の振る舞いは変わらない。

## Impact

- `src/components/features/IntegratedRouteDisplay.tsx`
- `src/app/globals.css`
- `src/components/features/__tests__/IntegratedRouteDisplay.test.tsx`
- `src/app/__tests__/ruby-accessibility-contract.test.ts`

経路データ、API、PDF、MCPの契約は変えない。
