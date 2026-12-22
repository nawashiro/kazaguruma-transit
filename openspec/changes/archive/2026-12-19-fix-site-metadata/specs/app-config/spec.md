# Spec Delta

## ADDED Requirements

### Requirement: 公開URLのhttps検証

設定を検証するコマンド（`npm run dev`、`npm test`、`npm run build`、`npm start`、Docker イメージのビルド）は、選択された設定の `appUrl` が絶対 URL であり、ホストが `localhost`、`127.0.0.1`、`[::1]` のいずれでもない場合は `https` スキームであることを検証しなければならない（MUST）。違反時は対象ファイルと期待する形式を日本語で示して非ゼロで終了しなければならない（MUST）。

#### Scenario: 配布先の設定がhttpである

- **WHEN** `appUrl` が `http://example.test` の設定でビルドする
- **THEN** 検証は `https` を求めるメッセージを出して失敗する

#### Scenario: 開発機の設定がhttpである

- **WHEN** `appUrl` が `http://localhost:3000` の設定でビルドする
- **THEN** 検証は成功する

#### Scenario: 相対URLである

- **WHEN** `appUrl` が `example.test` のような絶対 URL でない値である
- **THEN** 検証は失敗する
