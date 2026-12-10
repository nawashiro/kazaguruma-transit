# Proposal

## Why

`src/app/discussions/__tests__/page.streaming.test.tsx` の10件が、ビルド直後の初回実行に限って落ちる。症状は一様で、ページが「会話一覧を読み込み中...」のまま、データ取得のモックが一度も呼ばれない。再実行では全緑になる。

失敗記録を残す reporter を入れた直後に再現し、`.jest/last-failure.json` でスイートと症状を特定できた。テスト基盤として、この不安定さを残したまま他の監査を進めるのは危うい。

## What Changes

- 失敗の原因を、モックの取り付き（解決パスの不一致）と非同期待ちのどちらかに切り分ける。
- 原因に応じて、モックの指定をページの import と同じ `@/` エイリアスに揃えるか、待ちを明示的な `findBy`／`waitFor` に変える。
- 同じスイートを繰り返し実行し、全緑が続くことを確認する。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

なし。テストの安定化であり、観測できる振る舞いは変わらない。

## Impact

- `src/app/discussions/__tests__/page.streaming.test.tsx`
- 必要なら `jest.config.js` のテスト設定
