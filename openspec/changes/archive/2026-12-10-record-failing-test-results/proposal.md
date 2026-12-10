# Proposal

## Why

テストが落ちたとき、どのスイートのどのケースが失敗したかは標準出力にしか残らない。`npm test` の出力を末尾だけ見ていたため、直後の再実行で緑になると失敗の証拠が消え、原因を追えなくなった。実際に「最初の実行だけ10件落ちる」現象で、失敗したスイート名を特定できなかった。

失敗そのものを直す前に、失敗を観測できるようにする。

## What Changes

- テストが失敗したとき、失敗したスイート名とテストケース名を `.jest/last-failure.json` に残す。
- 全テストが成功したときは、前回の記録を削除する。
- 記録は Jest の reporter として実装し、`npm test` だけでなく unit と server の個別実行でも同じように残す。
- 記録先は既に git 管理外の `.jest/` 配下とし、追跡対象に加えない。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `test-infrastructure`: 失敗したテストの結果を機械可読なファイルへ残す要件を追加する。

## Impact

- `jest.config.js`
- `scripts/jest-failure-reporter.mjs`（新規）
- `scripts/__tests__/jest-failure-reporter.test.ts`（新規）
- `.gitignore`（`.jest/` は既に除外済みのため変更不要）
