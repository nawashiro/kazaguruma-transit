# OSM由来の生成物の準備

住所・名前の検索、徒歩距離、トイレ情報は、OSMの抽出から作る3つの生成物を使います。生成物はコードとライセンスが異なるため、リポジトリでは管理しません。`npm run dev`と`npm start`が起動時に`data/state/`へ作り、本番コンテナではボリュームに載せます。

クローン直後は`data/state/`が空です。初回の起動はOSM抽出133MBを取得するため時間がかかります。待たずに先へ進めたいときは、次で先に作れます。

```bash
npm run prepare-data
```

## 作り直す契機

起動の準備は、版・生成からの日数・入力の一致を確かめ、食い違えば自動で作り直します。待たずに作り直すのは次の場合です。

- 公開データセットへ施設を追加した、またはOSMで施設名や住所を直した。
- OSMでトイレや車いすの情報を直した。
- 停留所を変えた。
- 位置参照情報の新しい版が出た。

```bash
# 条件に関係なくすべてを作り直す
npm run prepare-data -- --force
```

地点索引と徒歩ネットワークを個別に作り直すときは、次のコマンドを使います。

```bash
npm run update-geocode-index   # 地点索引だけ
npm run update-walk-network    # 徒歩ネットワークだけ
```

## 取得物のキャッシュ

OSM抽出（133MB）、位置参照情報、標高タイルは`data/state/cache/`へ置きます。30日以内の取得物は再利用し、生成物を作り直しても取り直しません。OSMでトイレや車いすの情報を直してから反映されるまでは、最大でこの30日と次の生成まで待ちます。

取り直したいときは、キャッシュを消してから実行します。

```bash
rm -rf data/state/cache
npm run prepare-data
```

手元のOSM抽出を使うときは`GEOCODE_OSM_PBF`にパスを指定します。地点索引と徒歩ネットワークのどちらの生成でも使えます。

```bash
GEOCODE_OSM_PBF=/path/to/JP-13-latest.osm.pbf npm run update-geocode-index
```

## 置き場所

環境変数`DATA_STATE_DIR`で置き場所を変えます。相対パスはリポジトリのルートから解決します。

```bash
DATA_STATE_DIR=/var/lib/kazaguruma npm run prepare-data
```

置き場所を変えると、取得物も新しい場所へ取り直します。テストは`.jest/state`を使います。

## 失敗したとき

生成に失敗すると、`npm start`はサーバを起動せずに非ゼロで終わります。古い生成物で配信を始めることはありません。エラーに取得元のURLが出るので、そこから原因を確かめてください。

## 本番コンテナ

`compose.prod.yml`は`data/state`を名前付きボリュームに載せます。コンテナを作り直しても生成物と取得物が残ります。

ボリュームを消すと、次の起動でOSM抽出を取得し直します。

```bash
docker compose -f compose.prod.yml down -v
```
