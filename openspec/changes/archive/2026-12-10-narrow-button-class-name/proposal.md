# Proposal

## Why

`Button` の公開型は `className?: string` だが、実装は内部のホワイトリストに完全一致する値だけを連結し、それ以外を黙って捨てる。テスト専用の `test-custom-class` が実装に残り、プロダクションで使わない値も並ぶ。静的な色監査の境界を守るための制限であり、制限そのものは妥当。問題は、型が実態を表していないことにある。

## What Changes

- `className` を、実装が受け付ける値の union 型に絞る。
- 実装の条件式が持つ値を型と揃え、未使用の値とテスト専用の値を除く。
- テスト専用の `test-custom-class` と、使われていない値を除く。
- 色監査の対象と境界は変えない。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

なし。公開型と実装の不一致を直すもので、仕様の振る舞いは変わらない。

## Impact

- `src/components/ui/Button.tsx`
- `src/components/ui/__tests__/Button.test.tsx`
- `Button` の呼び出し元（`npm run typecheck` で検出する）
