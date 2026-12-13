# Tasks

## 1. 到達性の再確認

- [x] 1.1 削除対象の各メソッドについて、本番コードからの参照が0件であることを `grep` で再確認する。検証: 対象名ごとの参照件数を記録し、テスト以外の参照が無い

## 2. 購読経路の削除

- [x] 2.1 `DiscussionNdkGateway.subscribe` と `NostrService.subscribeToEvents` を削除する。検証: `npm run typecheck` が通り、`grep -rn "\.subscribe(" src` が ndk の購読だけを返す
- [x] 2.2 `streamEventsOnEvent` と、それだけが使う内部ヘルパーを削除する。検証: `npm run typecheck` が通る
- [x] 2.3 `streamApprovals`、`streamApprovalsForPosts`、`streamDiscussionMeta`、`streamReferencedUserDiscussions` を削除する。検証: `npm run typecheck` が通る

## 3. 承認読み取りの削除

- [x] 3.1 `getApprovalsOnEose`、`getApprovals`、`getApprovalsForPosts` を削除する。検証: `npm run typecheck` が通る

## 4. テストの削除

- [x] 4.1 `nostr-service.test.ts` から、削除したAPIを検査するテストを除く。検証: 残したテストが通り、削除したAPI名がテストに残らない
- [x] 4.2 コンポーネントテストのモックから、削除したAPIの足場を除く。検証: `grep -rn "streamApprovals" src` が0件

## 5. 検証

- [x] 5.1 `npm test`、`npm run typecheck`、`npm run lint` を実行し、すべて通ることを確認する
