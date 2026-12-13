# Tasks

## 1. 到達性の再確認

- [x] 1.1 削除対象20メソッドについて、本番コード・テスト・型位置・動的アクセスの参照が0件であることを `grep` で再確認する。検証: 対象名ごとの参照件数を記録する

## 2. 承認・掲載の読み取りを削除する

- [x] 2.1 `getReferencedUserDiscussions`、`getAdminApprovalEvents`、`getApprovedUserDiscussions`、`getPendingUserDiscussions`、`getApprovalEvents`、`getCommunityPostsToDiscussionList` を葉から順に削除する。検証: `npm run typecheck` が通る

## 3. 会話の読み取りを削除する

- [x] 3.1 `getDiscussions`、`getDiscussion`、`getDiscussionPosts`、`getUserEvaluationsForPosts`、`getDiscussionRequests`、`getProfiles`、`getEventByNaddr` を削除する。検証: `npm run typecheck` が通る

## 4. 作成とユーティリティを削除する

- [x] 4.1 `createDiscussionEvent`、`createDiscussionRequestEvent`、`createDeleteEvent`、`createDiscussionApprovalEvent`、`createApprovalRevocationEvent` を削除する。検証: `npm run typecheck` が通る
- [x] 4.2 `getPublicKeyFromPWK` と `createCommunityId` を削除する。検証: `npm run typecheck` が通る

## 5. 付随コードの整理

- [x] 5.1 削除で未使用になった import と型を除く。検証: `npm run lint` がエラーなく通る

## 6. テストの足場を削除する

- [x] 6.1 対象のテストファイルから、削除したメソッドのモック定義と「呼ばれていない」表明を除く。検証: 対象名がテストに残らない
- [x] 6.2 `grep -rn "getDiscussions\|getApprovedUserDiscussions\|createCommunityId" src` が0件になることを確認する

## 7. 検証

- [x] 7.1 `npm test`、`npm run typecheck`、`npm run lint` を実行し、すべて通ることを確認する
