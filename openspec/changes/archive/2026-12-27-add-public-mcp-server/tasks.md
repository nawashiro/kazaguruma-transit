# Tasks

## 1. 依存と基盤

- [x] 1.1 `@modelcontextprotocol/sdk`と`zod`を直接依存に追加して固定し、`npm ci`が通り、`npm run typecheck`と`npm run check:no-nostr-tools`が通ることを確かめる。`@modelcontextprotocol/sdk`の版と、`SERVER_EXTERNAL_PACKAGES`に加えない判断を記録する。
- [x] 1.2 `src/lib/mcp/web-url.ts`に、`appUrl`を起点に経路（`buildRouteResultsUrl`）、場所詳細、場所カテゴリ、意見交換（`buildNaddrFromDiscussion`）、意見交換一覧、ライセンスの絶対URLを組み立てる関数を置き、単体テストで各パスの形と`appUrl`の付き方を確かめる。
- [x] 1.3 `src/lib/mcp/route-input.ts`に出発地・目的地（座標・施設ID・OSM要素・場所名）と日時の入力型と変換を置き、日時が日本時間の壁時計文字列またはオフセット付きISO 8601をAsia/Tokyoの`YYYY-MM-DDTHH:mm`へ正規化し、省略時に現在時刻の日本時間を使うことを単体テストで確かめる。曜日・日付の境界（例: `2026-07-18T00:30:00Z` → `2026-07-18T09:30`）を含める。

## 2. 経路検索のレート制限の分離と経路ツール

- [x] 2.1 `searchRoutes`からレート制限の呼び出しを切り出し、内部の検索関数を直接呼ぶとレート制限を数えないこと、`searchRoutes`経由では従来どおり数えることをテストで確かめ、`src/lib/transit/search-routes.ts`を整理する。既存の`src/lib/transit/__tests__/search-routes.test.ts`と`src/app/api/__tests__/transit-production.test.ts`が通ることを確かめる。
- [x] 2.2 MCPの`schema`とツール出力の契約（`src/lib/mcp/schemas.ts`）を定義し、経路検索の結果を出力型へ写す処理を単体テストで確かめる。経路、乗換、徒歩距離、階段・坂の警告、直徒歩の提案、徒歩上限による経路なしの理由、周辺トイレ、目的地の車いす情報、人間確認用URLを含む。
- [x] 2.3 `/mcp`のRoute HandlerとMCPサーバーの組み立てを実装し、`initialize`、`tools/list`、`tools/call`、未対応メソッドのエラー応答、`Origin`ヘッダの許可・拒否、ステートレス（`Mcp-Session-Id`を発行しない）をユニットのルートハンドラーテストで確かめる。`tools/call`の入口で`checkRateLimit(getClientIp(...))`を一度だけ数え、上限時にツールを実行せずエラーを返すことも確かめる。
- [x] 2.4 `search_route`ツールを実装し、地点名・施設ID・OSM要素・座標のそれぞれの指定で内部検索が呼ばれ、日本時間の壁時計文字列とオフセット付き日時が同じ結果になることをテストで確かめる。

## 3. 地点・場所・停留所・ライセンスのツール

- [x] 3.1 `search_places`と`reverse_geocode`を実装し、`/api/geocode`と同じ結果（名前、住所、座標、種別、車いす、徒歩距離、OSM要素）と、場所詳細URLを含むことをテストで確かめる。
- [x] 3.2 `list_place_categories`、`list_places`、`get_place`を実装し、カテゴリ一覧、カテゴリ内・周辺の場所一覧、詳細（車いす、営業時間と営業状態、最寄り停留所への徒歩経路の距離と階段・坂、近くのトイレ、関連ページ、画像、OSM編集リンク）と、存在しない場所IDで見つからないことを示すエラーをテストで確かめる。
- [x] 3.3 `list_bus_routes`、`search_stops`、`get_timetable`を実装し、路線と停留所の一覧、名前・周辺検索（距離つき）、指定日の運行日での時刻表をテストで確かめる。結果に人間確認用URLが含まれないことも確かめる。調査結果のとおり、ブラウザ側の時刻表利用と異なる点（時刻の日本時間扱い）をテストで固定する。
- [x] 3.4 `get_licenses`を実装し、`/api/licenses`と同じ形のデータと依存のライセンス一覧、`/license`のURLを返すことをテストで確かめる。

## 4. Nostrのコミュニティ情報とキャッシュ

- [x] 4.1 `src/lib/mcp/nostr-cache.ts`に、注入した取得関数で期限付きキャッシュを作るテストを先に書く。期限内は再取得しない、期限切れは古い値を返しつつ裏で1回だけ更新する、同じキーの同時要求は1回の取得にまとめる、待ち上限を超えたらキャッシュがあれば古い値と理由を、なければ理由を返す、上限件数で古い順に捨てる、取得状況（取得時刻・取得元リレー・部分取得・理由）を保持する、を確かめてREDを確認した後に実装し、単体テストが通ることを確かめる。
- [x] 4.2 `get_bus_stop_advice`、`list_discussions`、`get_discussion`を実装し、既存の`readBusStopModerationSnapshot`・`projectBusStopSnapshot`・`getEvaluationsForPosts`・`createDiscussionNdkGateway`・`readDiscussionManagement`・`readDiscussionDetail`を再利用して、取得状況（`fetchedAt`、`relays`、`complete`、`reason`）と人間確認用URLを返すことを、取得関数を注入したテストで確かめる。`discussions.enabled`が偽のときは空の結果と理由を返すことも確かめる。Nostrへ送信する経路がないこと（購読と取得だけ）をコードとテストで確かめる。

## 5. PDFの埋め込みリソース

- [x] 5.1 経路の紙面の要求の組み立てを、画面の`RoutePdfExport`から共有可能な`src/lib/pdf/request-builder.ts`へ移し、画面の既存テストが通ることと、組み立て結果が`GeneratePdfRequest`の形を満たすことを単体テストで確かめる。
- [x] 5.2 `generate_route_pdf`と`generate_location_access_pdf`を実装し、要約のテキストと`application/pdf`の埋め込みリソースを返すこと、地図を省く指定で地図なしの経路紙面になること、場所IDからアクセス紙面を作ること、最寄り停留所のない場所と地図取得の失敗ではPDFを返さずエラーを返すことを、地図タイル取得と描画を注入したテストで確かめる。地図ありの経路紙面の応答の大きさを実測し、説明文と既定値の判断を記録する。

## 6. 案内ページのコードブロックと「AIから使う」

- [x] 6.1 案内パーサーのテストに、フェンス付きコードブロックが原文のまま読めること、中のルビ・強調・リンクを解釈しないこと、インラインコード・引用・脚注は引き続きエラーになること、表の記法は文字のままになることを先に書き、REDを確認してから`src/lib/guide/parse.ts`・`types.ts`を実装し、`npm run test:unit -- src/lib/guide/__tests__/parse.test.ts src/lib/guide/__tests__/guide-markdown.test.ts`が通ることを確かめる。
- [x] 6.2 レンダラーでコードブロックを`<pre><code>`として折り返し付きで描き、文字サイズが16px以上であること、既存の`usage.md`と`beginners-guide.md`の表示が変わらないことを`src/components/guide/__tests__/GuideArticle.test.tsx`で確かめる。
- [x] 6.3 `content/guides/usage.md`の末尾に`## AIから使う`の節を足し、AIへ追加を依頼する例文をフェンス付きコードブロックで載せ、画像を付けない。`content/guides/README.md`の記法の説明を更新する。`guide-content`のデルタ仕様のとおり「実装の仕組みを書かない」節の例外とコードブロックの節を満たすことを、案内のテストとビルド（`npm run build`）で確かめる。

## 7. ドキュメントと統合確認

- [x] 7.1 `docs/reference/mcp.md`にエンドポイントのURL、エージェントへの追加方法（`claude mcp add --transport http kazaguruma https://kazaguruma-transit.nawashiro.dev/mcp`などのコマンドと`.mcp.json`の形）、ツール一覧、URL・タイムゾーン・Nostrのキャッシュと部分取得・PDFの制限を書き、READMEの目的別一覧に加える。READMEから辿れることを確かめる。
- [x] 7.2 変更全体を通した確認として、`npm run lint`、`npm run typecheck`、`npm run build`、`npm run test:unit`が通り、本体に起動したサーバーの`/mcp`へcurlで`initialize`と`tools/list`と代表的な`tools/call`（経路検索、場所詳細、時刻表、停留所アドバイス、経路PDF）を送って結果の形を確かめる。Nostrツールを2回呼び、2回目がキャッシュから返ることを確かめる。アクセシビリティ監査（`npm run a11y:ci`）が通ることも確かめる。

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result.
