# Spec Delta

## ADDED Requirements

### Requirement: 紙面の和文書体

紙面の和文はNoto Sans CJK JPで組まなければならない（MUST）。紙面の組版にBIZ UDGothicを使ってはならない（MUST NOT）。

#### Scenario: 埋め込む書体を確かめる

- **WHEN** 経路のあるPDFの1ページ目を開く
- **THEN** 和文はNoto Sans CJK JPで表示される
- **THEN** BIZ UDGothicはPDFに埋め込まれていない

## MODIFIED Requirements

### Requirement: 字形の欠け

紙面に載せる文字は、地名、住所、アドバイスに含まれる文字を含めて、組版に使う書体が字形を持つことを確かめなければならない（MUST）。字形を持たない文字を含む場合は、PDFを生成せず、その文字を特定できるエラーにしなければならない（MUST）。字形のない文字を空白、豆腐、別の字にしてはならない（MUST NOT）。

#### Scenario: 字形のない文字を含む地名を刷る

- **WHEN** 地名またはアドバイスに、組版に使う書体が字形を持たない文字を含む経路からPDFを生成する
- **THEN** PDFを返さない
- **THEN** どの文字の字形が欠けているかを示す日本語のエラーを返す

#### Scenario: データの文字がすべて字形を持つ

- **WHEN** 掲載する地名、住所、アドバイスの文字を組版に使う書体で調べる
- **THEN** すべての文字が字形を持つ
