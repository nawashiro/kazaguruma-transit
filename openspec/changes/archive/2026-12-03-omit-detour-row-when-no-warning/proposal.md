# Proposal

## Why

場所詳細の「道のり」の行は、階段も勾配8パーセント超の坂も検出しなかったときに「階段も勾配8%を超える坂もありません。」と表示する。しかしこの判定は徒歩ネットワークから階段と坂を検出しなかったことしか意味しない。OSMのタグが欠けていれば、階段や坂があっても検出されない。無いことの証明にはならないため、この一文は「この道は安全である」という誤った保証として読まれる。

## What Changes

- 場所詳細の「最寄りのバス停」欄は、階段か勾配8パーセント超の坂の警告があるときだけ「道のり」の行を表示する。どちらも検出しないときは行そのものを表示しない。
- 「印刷する」で出力するアクセス紙面も同じく、警告があるときだけ道のりの欄を組む。
- 「階段も勾配8%を超える坂もありません。」の文言を、Webの欄と紙面の両方から削る。
- 徒歩経路を測れず障害の有無が分からない場合も、警告なしとして行を出さない。分からないことを「ありません」と書かない。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `location-nearest-stop`: 道のりの行を、階段か坂の警告があるときだけ持つ。警告がない場合にその旨を文字で示す要件を削る。
- `location-ui`: 最寄りバス停欄の行を、警告の有無に応じて3行または4行とし、警告がないときの道のりの行を表示しない。
- `printed-location-access-sheet`: 紙面の道のりの欄を、警告があるときだけ組む。

## Impact

- 変更: `src/components/features/LocationAccessSection.tsx`（行の表示条件と、警告がない場合の文言の削除）、`src/lib/pdf/location-sheet.ts`（道のりの欄の組み込み条件と、警告がない場合の文言の削除）。
- 検査: `src/components/features/__tests__/LocationAccessSection.test.tsx`、`src/lib/pdf/__tests__/location-sheet.test.ts`、`src/app/locations/location-detail/[id]/__tests__/page.test.tsx`。
- 変えない: 階段と坂の警告の文言、徒歩距離の表記、最寄りのバス停の選択、紙面の地図と帰属、`src/lib/pdf/ruby.ts`の「道のり」の読み。
