# Proposal

## Why

紙面と結果ページに、読み手の目に付く体裁の不揃いが残っている。紙面では地点の行が地点表記と住所の2行に割れ、乗換の乗車の行だけが1回目の乗車と形が違う。結果ページでは時刻が左寄りに詰まり、目的地の施設情報では「車いす情報」が下位の見出しなのに施設名と同じ大きさで出る。あわせて、地域の出張所である麹町出張所が「よく利用される施設から選択」に載っていない。

## What Changes

- 紙面の出発地と目的地の行は、役割の語、地点表記、住所を同じ行に続けて組む。住所を次の行へ送らない。
- 紙面の乗換の乗車の行は、1回目の乗車と同じく乗車停留所名を書き、路線名を独立した行に置く。
- **BREAKING**（紙面）: 乗換の停留所名を1度だけ置く規則をやめ、降車の行と乗車の行の両方に置く。Webの結果ページと同じ並びになる。
- 結果ページの経路の行は、地点の表記と時刻を1行の両端に置く。時刻の右端を目的地の写真の右端と同じ縦線に揃える。行の幅は写真の幅ではなく、写真の幅から経路図の丸の列と行の余白を引いた値にする。狭い画面では本文の列いっぱいにする。
- 結果ページの目的地の施設情報は、「車いす情報」と「バリアフリー情報」の見出しを、施設名の`h2`の次の階層に応じた18pxにする。施設詳細の`h2`は20pxのまま変えない。
- `data/destinations.json`へ麹町出張所（`urn:uuid:01a22420-b243-7834-8f5a-3c2bcf97645b`）を加え、`includeInRouteForm: true`で掲載する。「役場支所及び出張所」の掲載が5件から6件、全体の掲載が29件から30件になる。
- ビルド後の件数を記した`docs/how-to/update-location-data.md`を、実測に合わせて直す。いまの記述は場所91件・掲載36件・カテゴリ9件で、生成物の29件・6件とずれている。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `printed-route-sheet`: 地点の行の住所の置き方と、乗換の乗車の行の組み方を改める。乗換の停留所名を1度だけ置く要求を、Webと同じく降車と乗車の両方に置く要求へ替える。
- `route-search-results`: 経路の行の時刻の位置と、目的地の施設情報の見出しの文字の大きさを定める。

`destination-catalog`の要求は変えない。目録の`includeInRouteForm`で掲載を選ぶ契約は既にあり、今回はその選択内容だけを変える。

## Impact

- 変更: `src/lib/pdf/route-sheet.ts`（地点の行の組み立て、乗換の乗車の行）、`src/components/features/StopTimeDisplay.tsx`（行の右端の位置）、`src/components/features/BarrierAccessibility.tsx`（見出しの大きさ）、`data/destinations.json`、`docs/how-to/update-location-data.md`。
- 生成: `public/generated/location-data.json`（ビルド生成物、追跡外）。
- 検査: `src/lib/pdf/__tests__/route-sheet.test.ts`、`src/components/features/__tests__/StopTimeDisplay.test.tsx`、`src/components/features/__tests__/BarrierAccessibility.test.tsx`、`src/components/features/__tests__/IntegratedRouteDisplay.test.tsx`。
- 変えない: 経路検索の判断、紙面の警告の文言と並び、施設詳細の見出しの大きさ、地点索引と施設データの取得。
- 依存: 公開JSON-LD、OSMタグミラー、徒歩ネットワーク、交通DB（目録の再生成に使う）。
