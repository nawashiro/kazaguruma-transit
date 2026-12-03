# Spec Delta

## MODIFIED Requirements

### Requirement: 更新後も利用者向けの入出力を保つ

システムは依存更新後もGTFS取込、経路検索、地図、画像、PDFの入出力を保たなければならない（MUST）。APIの認証、入力制限、エラー処理を維持する。PDFの内容と用紙設定は`printed-route-sheet`と`printed-route-map`が定める。

#### Scenario: 更新後に既存形式の入力を処理する

- **WHEN** 利用者が既存形式で経路検索、地図取得、PDF生成を実行する
- **THEN** システムは既存形式の結果を返す
- **AND** 不正入力は既存の入力制限とエラー処理に従う

#### Scenario: 更新後にPDFを生成する

- **WHEN** 依存を更新した後、経路のある検索結果からPDFを生成する
- **THEN** PDFはA4縦2ページで、1ページ目にルート情報、2ページ目に地図を載せる
- **AND** 生成に失敗したときはPDFを返さずエラー応答を返す
