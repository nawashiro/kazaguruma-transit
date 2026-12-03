# Spec Delta

## MODIFIED Requirements

### Requirement: 結果後の行動の計測

結果ページでPDF出力またはカレンダー出力を開始したとき、`result_action`イベントを`action`（`pdf`または`calendar`）付きで送らなければならない（SHALL）。自動で読み込まれる停留所の議論・アドバイスの表示は、利用者の操作ではないため送らない（MUST NOT）。

#### Scenario: PDFを出力する

- **WHEN** 利用者が結果ページでPDF出力を開始する
- **THEN** `result_action`が`action=pdf`で送られる

#### Scenario: 結果ページを開いただけ

- **WHEN** 利用者が結果ページを表示し、何も操作しない
- **THEN** `result_action`を送らない
