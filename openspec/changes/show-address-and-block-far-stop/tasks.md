# Tasks

## 1. 警告の種類と判定を1か所に置く

- [x] 1.1 `src/lib/transit/walk-access-level.ts` に、千代田区の範囲外の警告の文言（バッジと警告文）を足す。位置情報だけを持つ地点を受け取り、住所も徒歩距離も無いときに真を返す判定も同じモジュールへ置く。`src/lib/transit/__tests__/walk-access-level.test.ts`（無ければ新設）で、住所と距離の有無の4通りを確かめる。
- [x] 1.2 遠さの警告文「ここから行くには遠すぎます！」も同じモジュールの定数にする。`WalkDistance.tsx` の警告バッジが従来どおりの文言を出すことを `src/components/features/__tests__/WalkDistance.test.tsx`（無ければ新設）で確かめる。

## 2. 確定済み地点の表示と警告

- [x] 2.1 `src/components/features/LocationFieldset.tsx` で、住所が無いときの表記から緯度と経度を外す。範囲外の地点には「千代田区の範囲外」のバッジと警告文を、遠すぎる地点には「バス停から遠すぎ」のバッジと「ここから行くには遠すぎます！」を、バッジの直下に `role="alert"` で出す。`src/components/features/__tests__/LocationFieldset.test.tsx` に、963mで警告文が出ること、537mで出ないこと、住所も距離も無い地点で範囲外の警告が出て遠さの警告が出ないこと、緯度と経度を出さないことを追加して通す。
- [x] 2.2 `src/components/features/OriginSelector.tsx` のGPS取得で、逆引きの応答から住所と徒歩距離の両方を写す。住所が無ければ「現在地（住所を特定できません）」を地点の表記にする。`src/components/features/__tests__/OriginSelector.test.tsx` の「逆引きだけが失敗しても取得済み座標を確定する」を、住所ではなく「現在地（住所を特定できません）」と範囲外の警告を確かめる形へ書き換え、距離を引き継ぐ場合のテストを足す。
- [x] 2.3 `src/components/features/LocationSuggestions.tsx` で、施設一覧から選んだ地点に施設の徒歩距離を写す。`src/components/features/__tests__/LocationSuggestions.test.tsx` に、535mの施設を選ぶと確定した地点が徒歩距離535を持つことを追加して通す。徒歩距離を持たない施設を選んでも範囲外の警告が出ないことを併せて確かめる。

## 3. 経路検索できない地点での抑止

- [x] 3.1 `src/components/features/HomeRouteForm.tsx` の送信で、両地点のどちらかが遠すぎるか範囲外のときに送信を止める。送信ボタンを押せなくし、ボタンの直前に理由を `role="alert"` で置く。Enterによる送信も止まるようにする。`src/components/features/__tests__/HomeRouteForm.test.tsx` で、963mの目的地を渡したときに送信されないこと、範囲外の出発地で送信されないこと、地点を320mへ選び直すと送信できることを確かめる。
- [x] 3.2 既存の「施設詳細から渡された目的地の徒歩距離を確定済みの表示へ渡す」など、963mの地点を確定済みとして使っていたテストを、検索できないことを前提とした期待へ書き換える。`npm run test:unit` で入力画面のテストがすべて通ることを確かめる。

## 4. 統合の確認

- [x] 4.1 `npm run lint` と `npm run typecheck` を通し、`openspec validate show-address-and-block-far-stop --strict` が通ることを確かめる。
- [x] 4.2 座標だけの地点に結果ページが従来どおり緯度と経度を出し、千代田区の外の地点の検索でも既存の案内を返すことを `src/lib/transit/__tests__/search-routes.test.ts` と `src/app/routes/__tests__/page.test.tsx` の既存テストで確かめる。逆引きAPIの応答は変えないため、`src/app/api/__tests__/geocode-route.test.ts` は変更しない。

## Workflow follow-up

- 仕様への反映と `openspec archive` は、実装のレビュー後に作業者が行う。
