# Tasks

## 1. 地点指定の解析

- [x] 1.1 `route-destination-request.ts` を `route-place-request.ts` へ移し、座標とOSM要素の読み取りを共有の関数にまとめる。`parseRouteDestinationRequest` の既存テスト（`route-destination-request.test.ts`）が変更なしで通ることを確認する。
- [x] 1.2 出発地の `parseRouteOriginRequest` を実装する。テストで、`origin=35,139` が座標として読めること、`origin_osm_type` と `origin_osm_id` の組が要素として読めること、座標と要素の併記、空値、重複、未知の種別、正の整数でないID、片側だけの指定が条件不正になることを確認する。
- [x] 1.3 OSM要素の解決を `osm-destination-resolver.ts` から `osm-place-resolver.ts` の `resolveOsmPlace` へ移し、`search-routes.ts` の呼び出しを合わせる。既存の `osm-destination-resolver.test.ts` を移した先で通ることを確認する。

## 2. 出発地の解決と表示

- [x] 2.1 `search-routes.ts` で出発地の指定を解決し、経路計算の座標と地点行の名前に使う。テストで、要素の出発地が索引の座標で検索されること、地点行の主表示が要素名になること、索引にない要素と索引を読み込めない場合が区別したメッセージになること、どちらの場合も経路計算を実行しないことを確認する。
- [x] 2.2 `parseRouteSearchParamsWithDestination` を `parseRouteSearchParamsWithPlaces` に変え、解決済みの出発地を受け取る。テストで、座標だけの結果URLが従来どおり検索条件へ戻ることと、座標だけの出発地が地点行の住所表示を保つことを確認する。
- [x] 2.3 出発地のOSM要素では施設情報の欄を表示しないことをテストで確認する。施設データが指す要素を出発地に指定しても、写真・関連リンク・車いす情報の欄が描かれないことを確かめる。

## 3. 入力フォームの送信

- [x] 3.1 `HomeRouteForm` の出発地の隠し項目を、要素を持つときは `origin_osm_type` と `origin_osm_id`、持たないときは `origin` の座標にする。テストで、サジェストから要素を持つ出発地を選んだときに要素だけが送られること、GPSの出発地と要素を持たない候補では座標だけが送られること、出発地を選び直したときに以前の指定が残らないことを確認する。
- [x] 3.2 出発地の一覧をまとめて送る`submittedDestination`相当の補助関数を出発地にも使えるようにし、既存の目的地の送信テストが通ることを確認する。

## 4. 統合確認

- [x] 4.1 開発サーバーで、座標だけの出発地、OSM要素の出発地、索引にない要素の出発地の3つの結果URLを直接開き、地点行の表記とエラー表示、320 CSS px相当の幅での折り返しを確認する。
- [x] 4.2 `npm test`、`npx tsc --noEmit`、`npm run lint`、`openspec validate add-osm-origin-identity --strict` を実行し、結果を記録する。
  - `npm test`: 242 suites / 2073 tests がすべて成功した。
  - `npx tsc --noEmit`: 型エラーなし。
  - `npm run lint`: エラーなし。既存の警告（未使用import、`<img>`、依存配列）だけが出た。
  - `openspec validate add-osm-origin-identity --strict`: 仕様は有効と判定された。
  - `git diff --check`: 空白の誤りなし。

## Workflow follow-up

- `openspec-archive-change` で仕様へ反映してアーカイブする。
