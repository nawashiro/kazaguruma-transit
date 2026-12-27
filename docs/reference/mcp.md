# MCPサーバーの使い方

風ぐるま乗換案内は、MCP（Model Context Protocol）サーバーを`https://kazaguruma-transit.nawashiro.dev/mcp`で公開しています。Claude Codeなどのコーディングエージェントや、MCPに対応したパーソナルエージェントから、経路、場所、停留所の時刻表、コミュニティの情報を調べられます。

認証は不要です。提供するツールは読み取り専用で、投稿や変更は行いません。

## エージェントへ追加する

Claude Codeでは、次のコマンドで追加できます。

```bash
claude mcp add --transport http kazaguruma https://kazaguruma-transit.nawashiro.dev/mcp
```

プロジェクトの`.mcp.json`へ書くときは、次の形にします。

```json
{
  "mcpServers": {
    "kazaguruma": {
      "type": "http",
      "url": "https://kazaguruma-transit.nawashiro.dev/mcp"
    }
  }
}
```

エージェントに「このURLをMCPサーバーとして追加して」とURLを伝えるだけでも追加できます。

## 提供するツール

| ツール | 内容 |
| --- | --- |
| `search_route` | 出発地・目的地・日時を指定して経路を検索する。経路があるときは経路上の停留所（乗車・乗換・降車）のアドバイスも返す |
| `search_places` | 名前や住所から地点の候補を探す |
| `reverse_geocode` | 緯度経度から住所と最寄り停留所までの徒歩距離を求める |
| `list_place_categories` | 場所のカテゴリ一覧を返す |
| `list_places` | カテゴリ内の場所一覧を返す |
| `get_place` | 場所の詳細を返す |
| `list_bus_routes` | 路線と停留所の一覧を返す |
| `search_stops` | 名前または周辺から停留所を探す |
| `get_timetable` | 停留所の時刻表を返す |
| `get_bus_stop_advice` | 好きな停留所のコミュニティによるアドバイスを返す。経路に含まれない停留所を個別に調べるときに使う |
| `list_discussions` | 意見交換の一覧を返す |
| `get_discussion` | 意見交換のスレッドを返す |
| `generate_route_pdf` | 経路の紙面PDFを返す |
| `generate_location_access_pdf` | 場所のアクセス紙面PDFを返す |
| `get_licenses` | ライセンス情報を返す |

経路検索の出発地と目的地は、場所名、施設ID、OpenStreetMapの要素、緯度経度のどれか一つで指定します。

## 経路検索の結果に含まれる停留所のアドバイス

経路があるとき、`search_route`の結果は停留所のコミュニティによるアドバイスを`stopAdvice`に含みます。対象は乗車・乗換・降車の停留所です。ウェブ版の結果ページと同じく、停留所ごとに評価の高い承認済みの投稿1件を選びます。

`stopAdvice`は`get_bus_stop_advice`の結果と同じ形で、`advice`に停留所ごとの`stop`、`content`、`evaluationStats`、`url`を並べ、取得状況として`url`、`fetchedAt`、`relays`、`complete`、`reason`を持ちます。経路がないときは`stopAdvice`を含めません。アドバイスの取得が失敗しても、経路検索の結果は返します。

経路に含まれない停留所を調べるときは、`get_bus_stop_advice`に停留所名を渡します。経路検索で取得したアドバイスは同じキャッシュを使うため、同じ停留所をすぐに`get_bus_stop_advice`で求めてもリレーへ問い合わせ直しません。

## 日時とタイムゾーン

`time`は日本時間の`YYYY-MM-DDTHH:mm`か、オフセット付きのISO 8601を受け付けます。サーバーはどちらもAsia/Tokyoの日本時間として扱います。`time`を省略すると現在時刻の日本時間を使います。

## 人間が確認するためのURL

ウェブ画面があるツールは、結果に`url`を付けます。経路は`/routes`、場所の詳細は`/locations/location-detail/{id}`、場所のカテゴリは`/locations/{category}`、意見交換は`/discussions/{naddr}`、ライセンスは`/license`へ移動します。時刻表と停留所検索には対応する画面がないため、`url`を含めません。

## コミュニティ情報のキャッシュと部分取得

経路検索に含まれる停留所のアドバイス、`get_bus_stop_advice`、意見交換の一覧、意見交換のスレッドは、Nostrの公開リレーから読み取ります。リレーへの問い合わせは遅く、応答が欠けることがあるため、サーバーは取得した内容をメモリにキャッシュします。

- 期限内の再取得は、リレーへ問い合わせずキャッシュから返します。期限はアドバイスが5分、意見交換が10分です。
- 期限を過ぎたときは、古い内容を返しつつ裏で更新します。
- 取得を待つ上限を超えたときは、キャッシュがあれば古い内容と理由を返します。
- 結果には`fetchedAt`（取得時刻）、`relays`（取得元リレー）、`complete`（全体を取得できたか）、`reason`（欠けた理由）を含めます。

キャッシュはサーバーのプロセスのメモリだけに置き、再起動で消えます。意見交換機能が無効な設定では、空の結果と理由を返します。

## PDFの返し方

`generate_route_pdf`と`generate_location_access_pdf`は、要約のテキストと`application/pdf`の埋め込みリソースを返します。PDFは利用中のエージェントが保存します。

`generate_route_pdf`は、`withMap`を`false`にすると地図のページを省いた紙面を返します。地図ありの紙面は、地図タイルを取得して描きます。地図を描けなかったときは、PDFを返さずエラーを返します。

## レート制限

MCPのツール呼び出しは、サイトの経路検索と同じIPごとのレート制限（1時間あたり600回）を共有します。上限を超えたときは、ツールを実行せずレート制限のエラーを返します。
