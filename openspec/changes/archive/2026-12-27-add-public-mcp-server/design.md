# Design

## Context

ウェブ版の情報はサーバー側の関数群（`searchRoutes`、`getGeocodeSearcher`、`loadLocationPageData` / `resolveLocationDetail` / `loadLocationAccess`、`resolveNearbyToilets` / `resolveRouteNearbyToilets`、`TransitService.process`、`getLicensePagePayload`、`renderRouteSheet` / `renderLocationAccessSheet`）がすべて持っており、画面と既存APIはそれらを呼ぶだけである。MCPも同じ関数を直接呼べば、情報の二重実装を持たずに済む。

制約:

- 本番のサーバーはNode 22、UTCのタイムゾーンで動く単一コンテナ。`next start`で動く単一プロセスで、共有メモリはそのプロセス内だけ。再起動で消える。
- 既存の経路検索は、時刻を`YYYY-MM-DDTHH:mm`の壁時計文字列として扱い、`new Date(time)`のローカル時刻として読む。UTCのサーバーではその文字列の数値をそのままGTFSの時刻として使う。
- `searchRoutes`は内部でレート制限を数える。経路検索以外のツールも同じバケツで数える必要がある。
- Nostrのリレー読み取りはサーバー側で動くことを確認済みだが、応答に2〜20秒かかることがあり、リレーごとに欠けることがある。読み取りの上限時間は既存設定（idle 2000ms、hard 5000ms）に従う。
- 案内ページのパーサーはコードブロックを書くとビルドを失敗させる。`usage.md`にコードブロックを置くにはパーサーの拡張が要る。
- PDFは地図タイルを外部から取得して描く。地図を省く経路紙面は外部取得を伴わない。生成は`PRINT_MAP_TIMEOUT_MS`で打ち切る。

## Goals / Non-Goals

**Goals:**

- `/mcp`の1エンドポイントで、ウェブ版の情報を取得するツール群を提供する。
- ツールの実装を既存のサーバー側関数の薄い組み立てに保ち、画面と同じ結果を返す。
- Nostrの遅さと不安定さを、サーバー側キャッシュと上限時間で吸収し、取得状況を結果に必ず示す。
- すべての結果に人間確認用のURLを添える。
- テスト可能な単位でツールの組み立てとキャッシュを切り出す。

**Non-Goals:**

- Nostrへの投稿、アカウントや署名の扱い。
- 認証・APIキー・利用者ごとの設定。
- データの恒久保存や、再起動をまたぐキャッシュ。単一プロセスのメモリに置く。
- 既存のHTTP APIの形式変更、画面の変更。
- MCPのResources・Prompts・Samplingの提供。ツールだけを提供する。
- サーバープッシュ型のストリーム通知。ステートレスで、JSON応答だけを返す。

## Decisions

### トランスポートはSDKのステートレスなStreamable HTTP

`@modelcontextprotocol/sdk`の`McpServer`と`WebStandardStreamableHTTPServerTransport`を`src/app/mcp/route.ts`のRoute Handlerに載せる。`sessionIdGenerator: undefined`でステートレスにし、`enableJsonResponse: true`でJSONを返す。Next.jsのRequest/Responseで完結し、追加のHTTPサーバーやNode専用APIを必要としない。

セッションを持たないのは、公開サーバーに接続ごとの状態を持たせる理由がないため。クライアントは`initialize`のたびに新しい接続として扱う。ツール呼び出しのたびに`McpServer`へ登録するか、共有のツール定義から要求ごとに組み立てる。共有の`McpServer`インスタンスを要求間で使い回すと要求ごとのIDの取り違えが起きるため、要求ごとに作る。

`@modelcontextprotocol/sdk`はESM専用で`zod`をピアに持つ。`zod`は既に間接依存として入っているが、直接依存として明示的に固定する。どちらもwebpackのライセンス一覧に載るため、`SERVER_EXTERNAL_PACKAGES`には加えない（実行時に`node_modules`から読む必要があるのは`pdfkit`系だけ）。`@modelcontextprotocol/sdk`の版は固定し、`check:no-nostr-tools`の対象には触れない。

採用した版は`@modelcontextprotocol/sdk` 1.32.3、`zod` 4.6.7（既存の間接依存と同じ版）。`package.json`で版を固定し、`npm ci`で解決できる。

### Originヘッダでブラウザ経由のDNSリバインディングを防ぐ

MCP仕様のセキュリティ勧告に従い、`Origin`ヘッダがある要求は`appConfig.appUrl`のオリジンとローカル開発のオリジン（`http://localhost:*`、`http://127.0.0.1:*`）だけを許可し、それ以外は403で拒否する。`Origin`のない要求（Claude Code、MCPクライアントの多く、curl）は通す。認証のない読み取り専用サーバーなので、これで守るのはブラウザ内の悪意あるページから`localhost`や公開ホストへ要求を送られる経路だけである。

### ツールの入力は、ウェブの画面が受け取るものに揃える

ツール名と役割:

| ツール | 役割 |
|---|---|
| `search_route` | 出発地・目的地・日時・出発/到着・速さ優先で経路を検索 |
| `search_places` | 文字列から地点の候補を探す |
| `reverse_geocode` | 緯度経度から住所と最寄り停留所距離を求める |
| `list_place_categories` | 場所カテゴリの一覧 |
| `list_places` | カテゴリまたは周辺の場所一覧 |
| `get_place` | 場所の詳細（車いす、営業時間、アクセス、トイレ） |
| `list_bus_routes` | 路線と停留所の一覧 |
| `search_stops` | 名前または周辺から停留所を探す |
| `get_timetable` | 停留所の時刻表 |
| `get_bus_stop_advice` | 停留所のコミュニティアドバイス（Nostr） |
| `list_discussions` | 意見交換の一覧（Nostr） |
| `get_discussion` | 意見交換のスレッド（Nostr） |
| `generate_route_pdf` | 経路の紙面PDF |
| `generate_location_access_pdf` | 場所のアクセス紙面PDF |
| `get_licenses` | ライセンス・帰属情報 |

`search_route`の出発地・目的地は、ウェブ版の入力と同じく「座標」「施設ID（`destination_0f05_id`）」「OSM要素」「場所名」を受ける。場所名は既存の地点検索で最上位の候補に解決し、解決した地名を結果に含める。ウェブ側の既存の解決順（施設ID・OSM要素・座標）をそのまま使い、場所名だけ手前で地点検索して座標へ直す。

日時は日本時間の壁時計文字列（`YYYY-MM-DDTHH:mm`）またはオフセット付きISO 8601を受け付ける。オフセット付きはAsia/Tokyoの壁時計文字列へ正規化してから既存の経路検索へ渡す。画面の入力（`datetime-local`）と同じ形になるので、経路検索の内部を変えず、UTCで動く本番サーバーでも日本時間として評価される。省略時は現在時刻の日本時間を使う。

結果は、既存の`RouteResultViewModel`からMCPの出力スキーマへ写す。内部の型をそのまま公開せず、ツールの契約として独立した出力型を定義する（エージェントが読む説明と項目名を固定するため）。経路がないときは理由（徒歩上限を超えた地点と距離、経路なし）を返す。

`get_timetable`は`TransitService.process`の`timetable`を呼ぶ。時刻の正規化は`search_route`と同じ。`search_stops`は`stop`クエリを使う。

### レート制限はtools/callの入口で一度だけ数える

`searchRoutes`からレート制限の呼び出しを外した内部関数（例: `searchRoutesCore`）を切り出し、既存の`searchRoutes`は「レート制限→内部関数」の順で呼ぶ形に保つ。MCPのRoute Handlerは、`tools/call`の入口で`checkRateLimit(getClientIp(request.headers))`を一度だけ数え、上限なら全ツールを実行せず制限エラーを返す。経路検索を内部関数で呼べば二重に数えない。IPの取り方は既存の`getClientIp`を共有する。

### Nostrはメモリキャッシュで返す

`src/lib/mcp/nostr-cache.ts`に、キー（アドバイスは停留所名の組、意見交換はnaddr、一覧は固定キー）ごとの`{ value, fetchedAt, relays, complete, reason }`を持ち、取得関数を注入できる形にする。

- 期限内（アドバイス5分、意見交換10分）はリレーへ問い合わせずキャッシュを返す。
- 期限切れは古い値を返しつつ、裏で取得を1回だけ走らせる（同じキーの同時要求は同じPromiseを待つ）。
- 取得の完了を待つ上限はツール側の待ち時間（既存のhardTimeoutMsと同等）とし、超えたらキャッシュがあれば古い値とその理由を返し、なければ「取得できなかった」と理由を返す。
- 結果には常に`fetchedAt`、`relays`（取得元）、`complete`（部分取得か）、`reason`（欠けた理由）を含める。
- 取得は既存の`readBusStopModerationSnapshot` + `projectBusStopSnapshot` + `getEvaluationsForPosts`、意見交換は`createDiscussionNdkGateway` + `readDiscussionManagement` / `readDiscussionDetail` を再利用する。
- キャッシュはプロセスのメモリだけに置き、永続化しない。work単位は最大数十件なので、上限件数（例: 100キー、古い順に捨てる）で頭打ちにする。
- `discussions.enabled`が偽のときはNostrツールを空の結果と理由で返す（既存画面と同じ判定）。

クライアント実装（sessionStorage、24時間、リレーごとの取得元を保存）を参考にしたが、サーバーでは共有できないため、TTLを短くして取得元を結果に含める形にしている。24時間はリレーの更新を反映するには長く、Nostrの助言は古い情報の害が大きいため、短い期限とstale-while-revalidateにする。

### PDFは検索から紙面生成までを1回で行う

`generate_route_pdf`は`search_route`と同じ入力を受け、内部で経路検索を行い、成功したら経路結果から紙面の要求を組み立てて`renderRouteSheet`を呼ぶ。要求の組み立ては、現在`RoutePdfExport`が画面のpropsから行っている処理を`src/lib/pdf/request-builder.ts`へ移し、画面とMCPで共有する。地図タイルは既存の`createTileFetcher`と`resolvePrintTileDirectory`を使う。`withMap: false`の指定で地図を省く経路紙面にする。

`generate_location_access_pdf`は場所IDを受け、既存の場所詳細・アクセス解決（`loadLocationAccess`）と`parseLocationAccessSheetRequest`の形で要求を組み立て、`renderLocationAccessSheet`を呼ぶ。最寄り停留所が見つからない場所はエラーを返す。

結果は要約のテキストと、MCPの埋め込みリソース（`type: "resource"`、`mimeType: "application/pdf"`、`blob`にbase64）を返す。ファイルを保存するのはクライアントの役目。地図ありは応答が大きくなるため、説明文に地図を省く指定を案内し、地図の失敗は既存APIと同じ文言のエラーにする。

実測（2026年12月、千代田区役所→神田駅、12月28日9時、地図タイルは初回取得）では、経路の紙面は地図なしでbase64約185KB、地図ありでbase64約1.2MB（応答全体で約1.21MB）、場所のアクセス紙面でbase64約636KBだった。地図ありを既定のままにする。MCPクライアントは4MB程度の応答を受け取れ、地図ありでも収まる。地図を省ける指定を常に用意する。

### 人間確認用のURL

`appConfig.appUrl`を起点に、既存の`buildRouteResultsUrl`、場所詳細のパス、カテゴリのパス、`buildNaddrFromDiscussion`、`/license`で組み立てる小さなヘルパーを`src/lib/mcp/web-url.ts`に置く。各ツールの出力の`url`欄に必ず入れる。画面のない時刻表と停留所検索には`url`欄自体を置かない。

### 案内ページにフェンス付きコードブロックを足す

パーサーの未対応一覧から`code`を外し、フェンス付きコードブロックだけを`{ type: "code", lang?: string, value: string }`のブロックとして読む。インラインコード（`inlineCode`）は引き続き未対応としてビルドを失敗させる。コードブロックの中身はルビ・強調・リンクを解釈せず原文のまま保持する。

レンダラーは`<pre><code>`で描き、`white-space: pre-wrap`と`overflow-wrap: anywhere`で折り返す。横スクロールを起こさないので、フォーカス可能なスクロール領域を作らずに済む。文字は16px以上（`text-base`以上）にし、利用者が選択してコピーできる通常のテキストとして置く。コードブロック専用のコピーボタンは付けない（文面は短く、選択で足りるため）。

`usage.md`の末尾に`## AIから使う`の節を足し、AIへ追加を依頼する例文1つをコードブロックで載せる。例文にはMCPサーバーのURL（`https://kazaguruma-transit.nawashiro.dev/mcp`）と依頼の意味だけを書き、実装の仕組みは書かない。この節は画面の部品ではなく文面をコピーする操作なので、画像を要する操作手順の節から除く（`guide-content`の仕様を更新）。`content/guides/README.md`の「使える記法」「使えない記法」も合わせて改める。

### ドキュメントの配置

利用者向けの参照文書を`docs/reference/mcp.md`に置き、ツールの一覧、追加コマンド、URL・タイムゾーン・キャッシュと部分取得の注意を書く。READMEの目的別一覧に足し、`documentation-governance`に従って入口から辿れるようにする。

## Risks / Trade-offs

- [Nostrの応答が遅く、初回のツール呼び出しが数秒かかる] → 取得を待つ上限を既存設定に揃え、キャッシュがあれば古い値を返す。画面と違い、エージェントは待ち時間の上限が重要なので、上限で必ず返す。
- [リレーが欠けて部分取得になる] → 結果に`complete`と`reason`、応答リレーを含め、キャッシュの更新は取得できた範囲で続ける。空のキャッシュを成功として返さない。
- [PDFのbase64が大きくなり、クライアントの応答上限に当たる] → 地図を省く指定を常に用意し、地図ありを既定にするかは実装時に実測して決める。地図描画の失敗は既存APIと同じくエラーとして返す。
- [レート制限のバケツをMCPと既存APIで共有する] → 同一IPのエージェント利用が既存の画面利用と同じ600回/時に入る。上限は既存APIと同じで、増やさない。`x-forwarded-for`がない直接アクセスは`0.0.0.0`のバケツに入る既存挙動を引き継ぐ。
- [共有の`McpServer`インスタンスを使い回すと要求間で応答が混ざる] → 要求ごとに`McpServer`とトランスポートを作る。ステートレスなので状態を引き継ぐ必要がない。
- [SDKの版が上がるとAPIが変わる] → 版を固定し、トランスポートとツール登録の境界を`src/app/mcp/route.ts`に閉じ込める。
- [案内パーサーの拡張で他の案内ページの描画が変わる] → コードブロック以外のノードの扱いは変えず、既存の`usage.md`と`beginners-guide.md`が同じ表示になることをテストで固定する。
- [PDFの紙面が地図タイルの取得に依存し、オフラインでは地図ありが失敗する] → 失敗時は地図を描けなかった旨のエラーを返し、地図なしの経路紙面は外部取得なしで成功する。

## Migration Plan

- 新しい依存`@modelcontextprotocol/sdk`と`zod`を追加し、`npm ci`で解決する。既存の依存の版は変えない。
- デプロイは通常のイメージ再ビルドだけで、追加の設定・環境変数・DBマイグレーションはない。
- ロールバックは`/mcp`のルートと関連モジュール・依存・案内の節を戻すだけで、既存の画面・API・データには影響しない。
