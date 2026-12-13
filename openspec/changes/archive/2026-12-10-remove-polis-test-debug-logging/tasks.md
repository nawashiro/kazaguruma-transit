# Tasks

## 1. 最小要件の境界テストへの置き換え

- [x] 1.1 `src/lib/evaluation/__tests__/polis-consensus.test.ts` の「should test exact minimum requirements scenario」から12行の `console.log` を削除し、参加者2人・投稿2件、参加者1人・投稿2件、参加者2人・投稿1件の3ケースを表形式で検査するテストへ置き換える。境界の内側では `groupAwareConsensus` のキーが入力の投稿と一致し値が0以上1以下であること、境界の外では空の結果を返すことを検査する。`node node_modules/.bin/jest --selectProjects unit --runTestsByPath src/lib/evaluation/__tests__/polis-consensus.test.ts` が通ることを確認する
- [x] 1.2 `grep -n "console\.log" src/lib/evaluation/__tests__/polis-consensus.test.ts` が何も返さないことを確認する

## 2. 統合検証

- [x] 2.1 `npm test`、`npm run typecheck`、`npm run lint` が通ることを確認する
- [x] 2.2 `git status --short` に変更が `src/lib/evaluation/__tests__/polis-consensus.test.ts` とOpenSpecの変更だけであることを確認し、`openspec validate remove-polis-test-debug-logging --strict` が通ることを確認する

## Workflow follow-up

- レビュー後、この変更をアーカイブする。
