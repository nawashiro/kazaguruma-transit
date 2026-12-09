# Proposal

## Why

場所詳細ページの見出しには施設名がそのまま出る。共通のページヘッダーがこの見出しに `ruby-text` を付けるため、ルビ表示が有効なときはRubyfulが施設名にもルビを振る。施設名は固有名詞であり、辞書の読みが正しいとは限らない。誤った読みは名称の理解を妨げ、ページの主題を読み違えさせる。

## What Changes

- 場所詳細ページの見出し（h1）をルビ付与の対象外にする。
- ページヘッダーに、見出しだけルビを外せる指定を加える。ほかのページの見出しは従来どおりルビを振る。
- パンくず、説明、本文、ページのメタデータは変えない。
- 場所詳細ページの見出しにルビが付かないことをテストで固定する。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `location-ui`: 場所詳細の見出しにルビを振らない要件を追加する。
- `breadcrumb-navigation`: ページ見出しのルビ付与を維持する記述に、画面ごとの対象外指定を認める例外を加える。

## Impact

- `src/components/layouts/PageHeader.tsx`
- `src/app/locations/location-detail/[id]/page.tsx`
- `src/components/layouts/__tests__/PageHeader.test.tsx`
- `src/app/locations/location-detail/[id]/__tests__/page.test.tsx`
- `src/app/locations/location-detail/[id]/__tests__/page.visual-contract.test.tsx`
