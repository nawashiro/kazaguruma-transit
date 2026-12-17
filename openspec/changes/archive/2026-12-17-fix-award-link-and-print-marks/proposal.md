# Proposal

## Why

受賞ページの「東京都の作品紹介を見る」リンクだけが黒地で、その中のルビがページ本文色のまま描かれるため、読みが地色に埋もれて読めない。

印刷用PDFの2ページ目では、見出しの番号を置く処理が文字の区切りごとに番号を余分に取り出す。そのため下の地図の見出しが `3 降車バス停 4 目的地` ではなく `3 4 降車バス停 目的地` となり、どの番号がどの地点を指すのか読み取りにくい。また、地図の番号丸と見出しの番号丸は黒く塗りつぶしており、印刷のインクを使う。順番を示すだけなら、白地に黒い縁と黒い数字でも読み取れる。

## What Changes

- 受賞ページの「東京都の作品紹介を見る」リンクを、白地の枠線ボタン（`btn-outline`）にする。
- ボタン内のルビをボタンの文字色に従わせ、ホバーなどで地色が変わっても読みを地色に埋もれさせない。
- PDF 2ページ目の見出しで、番号の印をプレースホルダの位置にだけ置く。下の地図の見出しを `3 降車バス停 4 目的地` の順にする。
- PDF 2ページ目の番号の丸を、地図のマーカーと見出しの印の両方で白地・黒縁・黒数字にする。

## Capabilities

### New Capabilities

なし

### Modified Capabilities

- `ruby-rendering`: ボタンとリンクのルビを要素の文字色に従わせ、地色が変わっても読めることを定める。受賞ページの作品紹介リンクを白地にする。
- `printed-route-map`: 2ページ目の番号の印を白地・黒縁・黒数字にし、見出しの印と地名の並びを固定する。

## Impact

- 画面: `src/app/award/page.tsx`、`src/app/globals.css`。
- PDF: `src/lib/pdf/typography.ts`、`src/lib/pdf/icons.ts`。
- テスト: `src/app/award/__tests__/page.test.tsx`、`src/app/__tests__/ruby-accessibility-contract.test.ts`、`src/lib/pdf/__tests__/typography.test.ts`、`src/lib/pdf/__tests__/icons.test.ts`。
