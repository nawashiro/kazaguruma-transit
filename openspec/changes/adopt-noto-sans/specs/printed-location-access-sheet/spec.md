# Spec Delta

## ADDED Requirements

### Requirement: 紙面の和文書体

紙面の和文はNoto Sans CJK JPで組まなければならない（MUST）。紙面の組版にBIZ UDGothicを使ってはならない（MUST NOT）。

#### Scenario: 埋め込む書体を確かめる

- **WHEN** 場所のアクセス紙面を開く
- **THEN** 和文はNoto Sans CJK JPで表示される
- **THEN** BIZ UDGothicはPDFに埋め込まれていない

## MODIFIED Requirements

### Requirement: 紙面の生成失敗

地図を描けない場合、PDFを返してはならない（MUST NOT）。代わりに、PDFを生成できなかったことを示す日本語のエラーを返さなければならない（MUST）。紙面の要求に施設名、停留所名、座標のいずれかが欠ける場合も、PDFを返さずエラーを返す（MUST）。組版に使う書体が字形を持たない文字を含む場合も、PDFを返さず、その文字を特定できる日本語のエラーを返す（MUST）。

#### Scenario: タイルを取得できない

- **WHEN** 地図のタイルの取得が失敗する
- **THEN** 応答はPDFを含まず、生成できなかった旨の日本語の説明を含む

#### Scenario: 座標が欠ける

- **WHEN** 施設の座標を含まない要求が届く
- **THEN** 応答はPDFを含まず、必要なデータが不足している旨を示す

#### Scenario: 字形のない文字を含む

- **WHEN** 施設名または停留所名に、組版に使う書体が字形を持たない文字を含む
- **THEN** 応答はPDFを含まない
- **THEN** どの文字の字形が欠けているかを示す日本語のエラーを含む

#### Scenario: 表示の失敗を伝える

- **WHEN** PDFの要求が失敗する
- **THEN** 場所詳細は欄の中にエラーの文言を表示し、ほかの欄を隠さない
