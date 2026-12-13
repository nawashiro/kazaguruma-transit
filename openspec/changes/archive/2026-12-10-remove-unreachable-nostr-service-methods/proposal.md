# Proposal

## Why

`NostrService` のメソッド38本のうち20本が、本番コードからもテストからも呼ばれていない。古い NIP-72 の読み取り経路と作成APIで、現行の詳細スナップショット経由の有限読みに置き換わった残骸である。テストはモックの定義と「呼ばれていない」表明で名前を保っているだけで、実装を消しても緑のまま通る。

外部参照を根にした呼び出しグラフでは、これら20本への入口が一つもない。合計573行。憲章の「使わないコードは破壊的に除去する」の直撃案件ですわ。

## What Changes

- 到達不能な20メソッドを `NostrService` から削除する。
- 削除で不要になる import と型を整理する。
- テストが持つモック足場（`getDiscussions: jest.fn()` など）と、呼ばれていないことを確認するだけの表明を削除する。

対象は、会話の一覧・単体・投稿の読み取り、承認と掲載の読み取り、作成系、`getPublicKeyFromPWK` と `createCommunityId`。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

なし。到達不能なコードの削除であり、観測できる振る舞いは変わらない。

## Impact

- `src/lib/nostr/nostr-service.ts`
- `src/app/discussions/[naddr]/edit/__tests__/page.test.tsx`
- `src/app/discussions/[naddr]/edit/__tests__/page.streaming.test.tsx`
- `src/app/discussions/[naddr]/approve/__tests__/page.streaming.test.tsx`
- `src/components/discussion/__tests__/BusStopMemo.streaming.test.tsx`
- `src/components/discussion/__tests__/BusStopDiscussion.streaming.test.tsx`
- `src/lib/discussion/__tests__/user-creation-flow.test.ts`
