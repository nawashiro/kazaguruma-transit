# Docker構成

`compose.yml`で開発構成を、`compose.prod.yml`で本番構成を起動します。

## 起動前の設定

凡例をコピーし、秘密を含むファイルの権限を狭めてください。

```bash
cp app-config.json.example app-config.json
cp app-config.json.example app-config.local.json
cp .env.local.example .env.local
cp transit-config.json.example transit-config.json
chmod 600 .env.local transit-config.json
```

設定を書き込んでください。設定ファイルがない場合、ビルドが失敗します。

`app-config.json`（本番用）と`app-config.local.json`（開発用）はブラウザへ配信されるため、秘密を書かないでください。本番用はテンプレートの開発用の値を配布先の値へ書き換えます。

`appUrl`は絶対URLで指定し、`localhost`、`127.0.0.1`、`[::1]`以外では`https`にしてください。`http`のままビルドすると設定検証が失敗し、イメージを作れません。単体で検証するときは次を実行します。

```bash
APP_CONFIG_ENV=production node scripts/ensure-app-config.mjs
```

`.env.local`、`.env`、`transit-config.json`は秘密を含みます。コミットせず、権限を狭めてください。

`sqlitePath`はコンテナ内の書込可能な場所を指定してください。ホストのDBをイメージへコピーしないよう、`.dockerignore`がSQLiteファイルを除外しています。別の拡張子を使う場合は、その保存先も除外してください。

ローカルGTFSを使うときは、Composeの`volumes`へ入力ディレクトリの読取専用マウントを足し、`agencies[].path`にコンテナ内のパスを指定してください。設定ファイルだけをマウントしても、ホストのGTFSは参照できません。

## 開発Compose

```bash
docker compose up --build
```

この構成は`npm run dev`ではなく`npm run start`を実行します。コード編集は自動で反映されません。変更したらビルドと起動をやり直してください。

GTFS入力を更新したときは、再生成して起動し直します。時刻表だけの更新に再ビルドは不要です。

```bash
docker compose restart app
```

## 本番Compose

`cloudflared`が同じnetworkで動き、`CLOUDFLARE_TUNNEL_TOKEN`を使います。`data/state`は名前付きボリューム`data-state`に載るため、生成物と取得物はコンテナの作り直しをまたいで残ります。

```bash
docker compose -f compose.prod.yml up --build -d
docker compose -f compose.prod.yml down
```

生成物と取得物も消すときは`down`に`-v`を付けます。次の起動でOSM抽出を取得し直します。時刻表の更新後は次を実行してください。

```bash
docker compose -f compose.prod.yml restart app
```

起動のたびに交通DBを破棄し、取り込みと検証をやり直してから配信を始めます。APIレート制限のカウンターもリセットされます。GTFSの取得先は起動時に使える必要があります。

取り込みか生成物の準備に失敗した起動は配信を始めません。旧DBへは戻りません。ログで原因を確認し、入力を直して起動し直してください。`restart: unless-stopped`のため失敗後も再起動を試みます。調査中は次で止まります。

```bash
docker compose -f compose.prod.yml stop app
```

## セキュリティ更新時の再取得と確認

`--no-cache`だけではベースイメージを取り直しません。`--pull`を付けます。

```bash
docker compose -f compose.prod.yml build --pull --no-cache app
docker compose -f compose.prod.yml run --rm --no-deps app node --version
```

Node.jsが22系の22.23.4以上であることを確認し、日時とバージョンを記録してください。生成したイメージでPDFを作り、内容と用紙設定も確認します。反映は次で行います。

```bash
docker compose -f compose.prod.yml up -d --no-build --force-recreate app
docker compose -f compose.prod.yml exec -T app node --version
```

稼働コンテナでも版を確認し、地図、画像、PDFを確かめてから完了としてください。古いイメージへ戻すと修正前の脆弱性も戻ります。ロールバックしてもDBの以前の状態へは戻りません。Dockerか本番設定がない環境では、ビルド、PDFの互換性、本番反映を未実施として記録してください。ローカル検証だけでは本番の修正完了を確認できません。
