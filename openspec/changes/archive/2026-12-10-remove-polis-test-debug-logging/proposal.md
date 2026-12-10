# Proposal

## Why

`src/lib/evaluation/__tests__/polis-consensus.test.ts` の末尾テスト「should test exact minimum requirements scenario」は、12行の `console.log` と、常に真になる `toHaveProperty`、結果の有無を変数へ入れるだけで何も主張しない分岐で構成されている。テスト出力を汚し、実行時間を使い、オラクルとしては機能していない。

`test-infrastructure` は「テストは対象モジュールの振る舞いを実際に呼び出して検査しなければならない（MUST）」「対象の分岐や状態更新を削ってもテストが成功し続ける状態を残してはならない（MUST NOT）」と定める。このテストはその要件を満たしていない。

## What Changes

- 12行の `console.log` を削除する。
- テストを、最小要件の境界を検査する表形式へ置き換える。
  - 参加者2人・投稿2件: `groupAwareConsensus` が入力の両方の投稿をキーに持つ。
  - 参加者1人・投稿2件: 空の結果を返す。
  - 参加者2人・投稿1件: 空の結果を返す。
- 合意スコアの厳密値は検査しない。現行実装の仕様は文書化されておらず、実装由来の値を固定すると実装の誤りを写すため。
- 実装コード、他のテストの `console.warn` / `console.info` / `console.error` は変えない。これらはソフト検証の診断とCLI文字列内の出力であり、今回の掃除対象ではない。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

なし。テストの整理であり、要件レベルの振る舞いは変えない。仕様の差分を作らないため `.openspec.yaml` に `skip_specs: true` を設定する。

## Impact

- 変更: `src/lib/evaluation/__tests__/polis-consensus.test.ts` のみ
- 変更しない: 実装、他のテスト、依存、CI設定
- 検証: 対象テスト、全スイート、typecheck、lintが通り、対象ファイルに `console.log` が残っていないこと
