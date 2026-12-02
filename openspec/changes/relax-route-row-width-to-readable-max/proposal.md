# Proposal

## Why

結果ページの経路の行は、幅を`sm:w-[calc(66.667%-0.5833rem)]`という式で決める。この式は、時刻の右端を目的地の写真の右端に揃えるためだけに、写真の割合から経路図の丸の列16pxと行の余白4pxを引く。写真の幅、丸の列、余白のどれかを変えると、式、定数、専用の検査が同時に黙って崩れる。

写真の`w-2/3`も同じ性質を持つ。写真を欄の3分の1ほどに抑えたいという視覚的な目安を、値として固定したものである。目安に厳密な意味はなく、数値に合わせて行の幅を決める理由もない。

利用者にとって意味があるのは一点だけである。地点表記と時刻が離れすぎないこと。いまの式は、そのために写真と経路図の内部寸法へ依存している。

## What Changes

- 経路の行の幅を、写真や経路図の寸法から切り離す。行は本文の列いっぱいを上限に広がり、読みやすい幅で止まる。時刻は行の右端に置く。
- 経路結果の写真の幅を、欄の割合ではなく一般語彙の上限で指定する。配信する画像を選ぶ`sizes`もその表示幅に合わせる。
- 仕様の「経路の行の時刻の位置」を廃し、「経路の行の幅と時刻の位置」を置く。写真の右端に揃える義務と、写真・丸の列・余白を変えない義務を削り、行の幅を写真や経路図の構造に依存させない義務と、幅を本文の列の内側で止める義務を置く。
- 行の幅を表すクラス定数と、写真の幅のクラス・`sizes`を縛る検査を削る。時刻を右端に置くこと、地点表記が折り返すこと、写真が装飾であることは引き続き検査する。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `route-search-results`: 「経路の行の時刻の位置」を削除し、「経路の行の幅と時刻の位置」を追加する。時刻を行の右端に置く点は保ち、行の幅を写真と経路図の構造から独立させる。

写真の幅は、`location-ui`の「場所写真のレスポンシブ表示」が定める`srcset`と`sizes`による選択を保つ限り、外観の目安にとどまる。`location-ui`の要求は変えない。

## Impact

- 変更: `src/components/features/StopTimeDisplay.tsx`（行の幅）、`src/components/features/LocationImageFigure.tsx`（`compact`の幅と`sizes`）。
- 検査: `src/components/features/__tests__/StopTimeDisplay.test.tsx`、`src/components/features/__tests__/IntegratedRouteDisplay.test.tsx`、`src/components/features/__tests__/DestinationFacilitySection.test.tsx`。
- 変えない: 地点表記の折り返し、時刻の表記と書式、写真の帰属表示、施設情報の見出しの大きさ、狭い画面で行を列いっぱいに広げる挙動。
- 依存なし。
