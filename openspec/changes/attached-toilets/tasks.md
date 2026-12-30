# Tasks

## 1. 抽出条件と属性の解決

- [x] 1.1 `scripts/__tests__/toilet-extract.test.ts` に、`amenity=toilets`に加えて`toilets=yes`・`toilets:wheelchair`だけ・`toilets:access`だけの要素を拾い、`toilets=no`と`toilets=separate`を落とすテストを追加し、失敗を確認する
- [x] 1.2 同じテストに、地物に紐づくトイレの車いす・利用条件・料金が宿主の`wheelchair`・`access`・`fee`を使わず`toilets:*`だけを使うこと、`name`を生成物へ書くこと、wayの代表点とrelation除外が変わらないことを追加し、失敗を確認する
- [x] 1.3 `scripts/lib/toilet-extract.ts` に候補条件と単独トイレ／地物に紐づくトイレの属性解決を実装し、1.1と1.2のテストを通す
- [x] 1.4 `scripts/__tests__/toilet-extract.test.ts` の既存テストを新しい候補条件に合わせて整理し、そのテストファイルを通す

## 2. トイレ情報の生成物

- [x] 2.1 `src/lib/location/__tests__/toilet-artifact.test.ts` に`name`の読み書き・null・版2での旧版拒否のテストを追加し、失敗を確認する
- [x] 2.2 `src/lib/location/toilet-artifact.ts` に`name`と版2を実装し、2.1のテストを通す
- [x] 2.3 `ToiletEntry`と`ToiletArtifact`を使うテストの固定値を`name`付きに更新し、`npm run typecheck`を通す

## 3. 実行時の選択と表示

- [x] 3.1 `src/lib/location/__tests__/nearby-toilets.test.ts` に生成物の`name`が`NearbyToilet`へ写るテストを追加し、失敗を確認してから`src/lib/location/nearby-toilets.ts`に実装し、テストを通す
- [x] 3.2 トイレ一覧の表示テストに、名前を状態より上に表示すること・名前が無いときは欄を出さないこと・編集リンクとGoogleマップのリンクの読み上げ名に名前を含めることを追加し、失敗を確認してから`src/components/features/NearbyToiletList.tsx`に実装し、テストを通す
- [x] 3.3 場所詳細と経路結果の表示テストを名前付きの行に合わせて更新し、それらのテストを通す

## 4. MCPと印刷の整合

- [x] 4.1 `src/lib/mcp/schemas.ts`のトイレスキーマと`route-output`・`route-tool`・`place-catalog-tool`のテストに`name`を追加し、失敗を確認してから実装し、MCP関連のテストを通す
- [x] 4.2 `NearbyToilet`を使う印刷地図とPDFのテストの固定値を更新し、印刷にトイレの名前を出さず選択規則も変えないことを確認して、印刷関連のテストを通す

## 5. 全体の確認

- [x] 5.1 `npm run typecheck`、`npm run lint`、`npm test`を通す
- [x] 5.2 `openspec validate attached-toilets --strict`を通し、仕様差分と実装にずれがないことを確認する
- [x] 5.3 `scripts/__tests__/prepare-data.test.ts` に、旧版のトイレ情報が再利用されず版2で作り直されるテストを追加し、通す
