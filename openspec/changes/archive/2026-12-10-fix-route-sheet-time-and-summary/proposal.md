# Proposal

## Why

仕様 `printed-route-sheet` は、読めない時刻を `時刻不明` とし、経路のないPDFでは要約の代わりに経路がない旨を置き、所要時間と乗換の欄を作らないと定める。実装は読めない時刻をそのまま印字し、経路なしでも `乗換0回` を要約に含める。

## What Changes

- `formatSheetTime` は、数値として読めない入力を `時刻不明` に置き換える。
- 経路のない紙面の要約は日付だけにし、所要時間と乗換の回数を出さない。
- 経路がない旨の本文は、従来どおり要約の下に置く。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

なし。既存の `printed-route-sheet` の要件に実装を合わせる。

## Impact

- `src/lib/pdf/request.ts`
- `src/lib/pdf/route-sheet.ts`
- `src/lib/pdf/__tests__/request.test.ts`
- `src/lib/pdf/__tests__/route-sheet.test.ts`
