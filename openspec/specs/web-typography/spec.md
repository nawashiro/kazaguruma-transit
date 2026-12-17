# web-typography Specification

## Purpose

画面の和文書体と、フォントの配信方法を定める。端末やOSによる字形の差をなくし、実行時に外部のフォントサービスへ要求しない。

## Requirements

### Requirement: 画面の和文書体

画面の和文はNoto Sans JPで組まなければならない（MUST）。和文の表示をOSの既定書体に委ねてはならない（MUST NOT）。

#### Scenario: 端末が違っても同じ字形で読む

- **WHEN** 任意のページを開く
- **THEN** 和文はNoto Sans JPで表示される
- **THEN** OSの既定和文書体の字形に依存しない

### Requirement: フォントの配信

画面のフォントは同一オリジンから配信しなければならない（MUST）。実行時に外部のフォントサービスへ要求を送ってはならない（MUST NOT）。

#### Scenario: 初回表示で外部へ要求しない

- **WHEN** 任意のページを初めて開く
- **THEN** fonts.googleapis.comとfonts.gstatic.comへ要求を送らない
- **THEN** 和文の字形が表示される

### Requirement: 字形の欠け

Noto Sans JPが字形を持たない文字は、ブラウザのフォールバック書体で表示しなければならない（MUST）。空白や豆腐にしてはならない（MUST NOT）。

#### Scenario: 字形を持たない文字を表示する

- **WHEN** Noto Sans JPが字形を持たない文字を含むページを開く
- **THEN** その文字はブラウザのフォールバック書体で表示される
- **THEN** 空白や豆腐に置き換わらない
