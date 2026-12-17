# Proposal

## Why

画面の和文は、`body`の`Arial`に和文グリフが無いためOSの既定書体へ委ねられており、macOS、Windows、Android、Linuxで字形が変わる。紙面だけがBIZ UDGothicで組まれ、画面と紙で書体が一致していない。

書体の知識のない61歳の利用者に、事前説明なしで16pxの比較を見せたところ、Notoの方が読みやすいと評価した。同じ比較で、Notoは`0`と`O`の区別、`ー`と`一`の太さの差でも優れていた。画面と紙面をNotoへ統一し、BIZ UDGothicと、字形の欠けを別書体へ振る仕組みをやめる。

## What Changes

- 画面の和文をNoto Sans JPで組む。`next/font/google`の可変フォントをビルド時に取得し、同一オリジンから配信する。日本語はunicode-rangeで分割されたファイルのうち、そのページで使う分だけを取得する。
- 画面の`body`から`Arial`を外し、Geist Sansの読み込みを削除する。Geist Monoはnpubとコードの表示に残す。
- **BREAKING**（紙面）: 紙面の和文をBIZ UDGothicからNoto Sans CJK JPへ変える。RegularとBoldをビルド時に取得してPDFへ埋め込む。BIZ UDGothicの取得と埋め込みを削除する。
- 紙面の組版から副書体への振り分けを削除する。組版に使う書体が字形を持たない文字を含む場合は、PDFを生成せず、その文字を特定できるエラーにする。空白や豆腐を刷らない。
- ライセンス表記からBIZ UDGothicを外し、WebのNoto Sans JPと紙面のNoto Sans CJK JPを並べる。
- 16pxの下限、時刻列の幅、文字の大きさ、2ページ構成は変えない。

## Capabilities

### New Capabilities

- `web-typography`: 画面の和文書体、フォントの配信元、実行時の外部フォント要求の有無を定める。

### Modified Capabilities

- `printed-route-sheet`: 紙面の和文書体をNoto Sans CJK JPに定め、字形の欠けを「別書体で補う」から「PDFを生成しない」へ変える。
- `printed-location-access-sheet`: 紙面の和文書体をNoto Sans CJK JPに定め、字形の欠けを生成失敗の条件へ加える。

## Impact

- `src/app/layout.tsx`、`src/app/globals.css`（フォントの読み込みとフォントスタック）
- `src/lib/pdf/fonts.ts`、`src/lib/pdf/font-set.ts`、`src/lib/pdf/text-runs.ts`、`src/lib/pdf/baseline.ts`、`src/lib/pdf/typography.ts`、`src/lib/pdf/route-sheet.ts`、`src/lib/pdf/location-sheet.ts`（紙面の書体と組版）
- `src/lib/license/openDataLicenses.json`、ライセンスページの表示内容
- `src/lib/pdf/__tests__`、`src/app/__tests__`（書体とPDFのテスト）
- ビルド時の取得物（紙面のNoto Regular/Bold、約33.5MB。Webは分割ファイル約5.2MB）
- PDFの見た目（文字の大きさ、改行、時刻列、地図の番号）。Webの画面、API、データベースは変わらない。
