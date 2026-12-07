# Proposal

## Why

出発地をGPSから選ぶと、住所の逆引きに失敗したときに緯度と経度がそのまま表示される。利用者は自分の居場所を数字で示されても、どこを指しているのか読み取れない。また、GPSで確定した現在地は逆引き結果の歩行距離を捨てており、施設一覧から選んだ地点も歩行距離を捨てているため、入力画面で「バス停から遠い」「バス停から遠すぎ」が出ない。利用者は入力画面では行けると見せかけられ、経路検索結果へ進んで初めて経路が得られないと知らされる。

さらに、住所も徒歩距離も得られない地点を、警告の文言が「バス停から遠すぎ」とだけ述べる。実際のところは千代田区の外にいることがほとんどで、停留所が遠いのではなく、その地点を経路検索の対象にできない。原因を取り違えさせる警告は、選び直しの判断を誤らせる。

## What Changes

- 確定済みの地点に緯度と経度を表示しない。GPSの住所を特定できないときは「現在地（住所を特定できません）」と表示する。
- GPSで取得した現在地に、最寄りバス停までの徒歩距離を持たせる。施設一覧から選んだ地点も徒歩距離を保つ。
- 確定済みの地点がバス停から750mを超えるとき、警告バッジ「バス停から遠すぎ」の直下に「ここから行くには遠すぎます！」を表示する。
- 住所も徒歩距離も得られない地点には、遠さではなく範囲外であることを示す警告「千代田区の範囲外」と「千代田区の外の地点は経路を検索できません。住所か建物名で地点を選び直してください。」を表示する。
- 出発地か目的地がバス停から750mを超えるとき、または千代田区の範囲外であるとき、経路検索の送信を止める。ボタンの押下でもEnterでも結果ページへ遷移させない。
- 住所を解決できない座標を返す逆引きAPIの挙動は変えない。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `route-search-form`: 確定済み地点の住所表示、GPSの徒歩距離、遠さと範囲外の2種類の警告、検索の抑止を定める。

## Impact

- `src/components/features/OriginSelector.tsx` は、住所を特定できない現在地の表記と徒歩距離の引き継ぎを行う。
- `src/components/features/LocationSuggestions.tsx` は、施設一覧の徒歩距離を確定した地点へ渡す。
- `src/components/features/LocationFieldset.tsx` は、警告の種類に応じたバッジと警告文を出す。
- `src/components/features/HomeRouteForm.tsx` は、経路検索できない地点があるときに送信させない。
- `src/lib/transit/walk-access-level.ts` は、範囲外の警告の文言を持つ。
- `src/types/core.ts` は、徒歩距離を測れなかったことを示す任意の項目を持つ。
- `src/components/features/__tests__/OriginSelector.test.tsx`、`HomeRouteForm.test.tsx`、`LocationFieldset.test.tsx`、`LocationSuggestions.test.tsx` を新しい挙動へ合わせる。
