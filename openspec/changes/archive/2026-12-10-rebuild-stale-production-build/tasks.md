# Tasks

## 1. 鮮度判定

- [x] 1.1 `isProductionBuildUsable` にビルド入力の mtime 比較を加える。検証: 入力より古い `BUILD_ID` で偽、新しい `BUILD_ID` で真になる単体テストが通る
- [x] 1.2 manifest 欠落の既存テストが通り、鮮度の追加で判定が緩まないことを確認する

## 2. 統合の確認

- [x] 2.1 古い `.next` を残したまま `npm test` を実行し、production ビルドが走ってから server プロジェクトが完了することを確認する

## 3. 検証

- [x] 3.1 `npm test`、`npm run typecheck`、`npm run lint` を実行し、すべて通ることを確認する
