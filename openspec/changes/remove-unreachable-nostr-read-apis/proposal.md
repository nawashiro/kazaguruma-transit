# Proposal

## Why

承認画面と会話一覧は、詳細スナップショットを有限に読む経路へ置き換わった。以前の購読ベースの読み取りはどこからも呼ばれておらず、テストだけが緑で守っている。`getApprovalsOnEose`、`streamApprovals`、`streamApprovalsForPosts`、`streamEventsOnEvent`、`subscribeToEvents` は本番コードから到達できず、`discussion-ndk-gateway` の `subscribe` も呼び出し元を持たない。緑のテストが、使われないAPIの削除を妨げている。

## What Changes

- 到達不能な購読・承認読み取りAPIを `NostrService` から削除する。対象は `subscribeToEvents`、`streamEventsOnEvent`、`streamDiscussionMeta`、`streamApprovals`、`streamApprovalsForPosts`、`getApprovalsOnEose`、`getApprovals`、`getApprovalsForPosts`、`streamReferencedUserDiscussions`。
- `DiscussionNdkGateway` から `subscribe` を削除する。
- 上記だけが使う内部ヘルパーを整理する。
- 上記を検査しているテストを削除する。
- 有限読みの経路（`getEventsWithCompletion`、`getEventsOnEose`、投稿と評価の取得、署名と公開）は変えない。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

なし。到達不能なコードの削除であり、観測できる振る舞いは変わらない。

## Impact

- `src/lib/nostr/nostr-service.ts`
- `src/lib/nostr/discussion-ndk-gateway.ts`
- `src/lib/nostr/__tests__/nostr-service.test.ts`
- `src/lib/nostr/__tests__/discussion-ndk-gateway.test.ts`（`subscribe` を検査している場合）
- 呼び出し元の型（`NostrService` を参照するテストのモック）
