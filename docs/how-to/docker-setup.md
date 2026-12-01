# Docker構成

このプロジェクトは`compose.yml`で開発構成を、`compose.prod.yml`で本番構成を起動します。

Prisma 7でのキャッシュの扱いは[交通キャッシュの再生成](rebuild-transit-cache.md)を参照してください。Dockerfileは依存導入前にschemaを配置し、`npm ci`でクライアントを生成します。

## 起動前の設定

凡例をコピーし、秘密を含むファイルの権限を狭めてください。

```bash
cp app-config.json.example app-config.json
cp app-config.json.example app-config.local.json
cp .env.local.example .env.local
cp transit-config.json.example transit-config.json
chmod 600 .env.local transit-config.json
```

設定を書き込んでください。設定ファイルがない場合、buildが失敗します。ビルド中に交通DBを作成したりGTFSを取得したりすることはありません。場所データなど他のビルド入力は必要です。

以下は外部に公開される設定です。秘密を書かないでください。

- `app-config.json`: 本番のクライアントアプリ設定です。`compose.prod.yml`と`npm run build`が読みます。テンプレートの開発用の値を配布先の値へ書き換えてください。
- `app-config.local.json`: 開発のクライアントアプリ設定です。`compose.yml`と`npm run dev`が読みます。

`npm run build` は場所artifactを生成します。OSM抽出から作る地点索引と徒歩ネットワークは、サーバの起動時に作ります。初回の起動は、OSM抽出133MBを取得するため時間がかかります。生成物の条件は[OSM由来の生成物の準備](prepare-data.md)を参照してください。

以下は秘密を含む設定です。コミットをしないでください。権限を狭めてください。

- `.env.local`: 開発用のサーバー設定です。秘密値を置きます。本番では必要ありません。
- `.env`: 本番用のサーバー設定です。`compose.prod.yml`が読みます。開発では必要ありません。
- `transit-config.json`: GTFS用のサーバー設定です。本番でも開発でも必要です。

起動のたびに交通DBを破棄し、スキーマ作成・GTFS取込・検証・OSM由来の生成物の準備のあとに配信を始めます。APIレート制限のカウンターもリセットします。GTFSの取得先は起動時に利用可能である必要があります。`sqlitePath` はコンテナ内の書込可能な場所を指定してください。ホストのDBをイメージへコピーしないよう、`.dockerignore` でSQLiteファイルを除外しています。独自の拡張子を使う場合は、その保存先も除外してください。

ローカルGTFSを使う場合は、Composeの `volumes` にGTFS入力ディレクトリの読取専用マウントを追加し、`agencies[].path` にコンテナ内のパスを指定してください。設定ファイルだけをマウントしても、ホストのGTFSは参照できません。DBを入力ディレクトリへ配置しないでください。

## 開発Compose

`compose.yml`は以下に注意してください。

- `.env.local`をcontainerの環境変数へ渡します。
- `NODE_ENV=development`と`DEBUG=true`を設定します。

以下のコマンドで開発コンテナをビルド・起動します。

```bash
docker compose up --build
```

この構成は`npm run dev`を実行しません。`npm run start`を実行するため、コード編集の自動反映を保証しません。コードを変更した後はbuildと起動をやり直してください。

GTFS入力を更新した後は、次のコマンドで再生成して起動し直します。時刻表だけの更新に再ビルドは不要です。

```bash
docker compose restart app
```

## 本番Compose

`compose.prod.yml`は以下に注意してください。

- `.env`をcontainerの環境変数へ渡します。
- `NODE_ENV=production`を設定します。
- `cloudflared`を同じnetworkで起動し、`CLOUDFLARE_TUNNEL_TOKEN`を使います。
- `data/state`を名前付きボリューム `data-state` に載せます。生成物と取得物がコンテナの作り直しをまたいで残ります。

以下のコマンドで本番コンテナをビルド・起動します。

```bash
docker compose -f compose.prod.yml up --build -d
```

停止するときは次を実行します。

```bash
docker compose -f compose.prod.yml down
```

生成物と取得物を消すときは `-v` を付けます。次の起動でOSM抽出を取得し直します。

```bash
docker compose -f compose.prod.yml down -v
```

時刻表の更新後は、次を実行してください。

```bash
docker compose -f compose.prod.yml restart app
```

取込・検証・生成物の準備に失敗した起動では配信を始めません。旧DBへは戻りません。ログで原因を確認して入力や権限を直し、起動し直してください。`restart: unless-stopped` の本番構成は失敗後も再起動を試みるため、調査中は `docker compose -f compose.prod.yml stop app` で停止できます。

## セキュリティ更新時の再取得と確認

本番設定を用意した環境で、ベースイメージを取得し直してください。通常のビルドでは取得処理のキャッシュを再利用する場合があり、`--no-cache` だけではベースイメージを再取得しません。

```bash
docker compose -f compose.prod.yml build --pull --no-cache app
docker compose -f compose.prod.yml run --rm --no-deps app node --version
```

Node.js は 22 系の 22.23.4 以上であることを確認してください。確認日時とバージョンを記録し、生成イメージで PDF を生成して内容と用紙設定を確認してください。

確認したイメージを本番へ反映するときは、コンテナを再作成してください。

```bash
docker compose -f compose.prod.yml up -d --no-build --force-recreate app
docker compose -f compose.prod.yml exec -T app node --version
```

稼働コンテナでも修正条件を満たすことを確認し、日時とバージョンを記録してください。地図、画像表示、PDF 出力を確認してから反映完了としてください。起動時には交通DBを再生成します。

Docker または本番設定がない環境では、イメージのビルド、PDF の互換性、本番反映を未実施と記録してください。アプリのローカル検証だけでは本番の修正完了を確認できません。古いイメージへ戻すと修正前の脆弱性も復帰します。ロールバックしても DB の以前の状態への復帰は保証されません。

## PDFの生成に使うもの

PDFはブラウザを使わず、サーバーで組み立てます。Chrome と日本語フォントのパッケージはイメージに含めません。

- 和文フォントはビルド時に取得し、`data/state/cache/fonts` に置きます。取得元とSHA-256は `src/lib/pdf/fonts.ts` に固定しています。
- 地図のタイルは生成時に `https://tile.openstreetmap.org` から取得し、`data/state/cache/tiles` に置きます。7日以上を下限に再利用します。
- どちらの置き場所も `data/state` のボリュームに入ります。コンテナを作り直しても取得物は残ります。

外部への到達性は、ビルド時のフォント取得と、PDF生成時のタイル取得の2か所です。どちらかが使えないときは、PDFを生成せずエラーを返します。
