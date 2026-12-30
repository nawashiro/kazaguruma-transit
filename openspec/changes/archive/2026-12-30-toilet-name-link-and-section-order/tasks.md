# Tasks

## 1. トイレの名前のリンク

- [x] 1.1 `src/components/features/__tests__/NearbyToiletList.test.tsx` に、名前の有無にかかわらず先頭に名前行のリンクがあり、名前が無ければ「トイレ」と表示するテストと、node・wayそれぞれのOSM要素ページへのhref、新しいタブと`rel="noopener noreferrer"`、距離と状態と名前を含む読み上げ名のテストを追加し、失敗を確認する
- [x] 1.2 `src/components/features/NearbyToiletList.tsx` に名前行のOSMリンクと名前が無いときの「トイレ」表示を実装し、1.1のテストを通す
- [x] 1.3 名前の欄を表示しないことと行に「トイレ」を表示しないことを期待している既存テストを新しい規則に合わせて更新し、トイレ一覧・場所詳細・経路結果の該当テストを通す

## 2. 経路検索結果のトイレの節の位置

- [x] 2.1 `src/components/features/__tests__/RouteSearchResults.test.tsx` に、施設の目的地ではトイレの節が目的地の施設情報より後、出力操作と掲示板より前にあることを確認するテストと、OSM要素の目的地・座標の目的地でも施設情報または経路図の後に同様に置かれることを確認するテストを追加し、失敗を確認する
- [x] 2.2 `src/components/features/RouteSearchResults.tsx` でトイレの節を目的地の施設情報の後に置く形に変え、`RouteResultCommunity` の既存のメモ・施設情報・出力操作・掲示板の順を保ったまま2.1のテストを通す
- [x] 2.3 `src/components/features/__tests__/RouteSearchResults.nearby-toilets.test.tsx` と `src/app/routes/__tests__/page.test.tsx` のトイレ表示テストを新しい順序と名前行に合わせて更新し、それらのテストを通す

## 3. 全体の確認

- [x] 3.1 `npm run typecheck`、`npm run lint`、`npm test`を通す
- [x] 3.2 `openspec validate toilet-name-link-and-section-order --strict`を通し、仕様差分と実装にずれがないことを確認する
