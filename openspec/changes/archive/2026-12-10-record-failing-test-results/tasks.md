# Tasks

## 1. reporter の実装

- [x] 1.1 `scripts/jest-failure-reporter.mjs` を追加し、失敗時に `.jest/last-failure.json` を書き、成功時に削除する。検証: 失敗結果を渡すとファイルができ、成功結果を渡すと消える単体テストが通る
- [x] 1.2 失敗メッセージを先頭2,000文字に切り、書き込み例外でテスト結果を変えない。検証: 例外を起こすパスを渡しても reporter が throw しない

## 2. 設定への接続

- [x] 2.1 `jest.config.js` の reporters に reporter を追加し、unit と server の両方で動くようにする。検証: `npm run test:unit` の失敗で記録が残る

## 3. 動作確認

- [x] 3.1 意図的に失敗するテストを一時的に置き、`npm test` 後に記録へスイート名とテスト名が入ることを確認してから取り除く。検証: 記録の内容を目視し、成功後にファイルが消えることを確認する

## 4. 検証

- [x] 4.1 `npm test`、`npm run typecheck`、`npm run lint` を実行し、すべて通ることを確認する
