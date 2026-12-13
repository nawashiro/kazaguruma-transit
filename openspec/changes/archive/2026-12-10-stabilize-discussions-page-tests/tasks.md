# Tasks

## 1. 原因の切り分け

- [x] 1.1 モックの指定をページの import と同じ `@/components/discussion/DiscussionManagementProvider` に揃え、`virtual` を外す。検証: `npm run typecheck` が通り、対象スイートが通る

## 2. 繰り返し実行での確認

- [x] 2.1 対象スイートを20回連続で実行し、すべて緑であることを確認する
- [x] 2.2 `--runInBand` で5回実行し、すべて緑であることを確認する
- [x] 2.3 `BUILD_ID` を消して再ビルドを挟む `npm test` を3回実行し、対象スイートが落ちないことを確認する。検証: 各回の後に `.jest/last-failure.json` が存在しない

## 3. 残った場合の対処

- [x] 3.1 それでも落ちる場合の `findBy`／`waitFor` への置き換えは、再発しなかったため実施しない

## 4. 検証

- [x] 4.1 `npm test`、`npm run typecheck`、`npm run lint` を実行し、すべて通ることを確認する
