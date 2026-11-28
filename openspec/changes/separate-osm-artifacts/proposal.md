# Proposal

## Why

OSM由来の生成物（`data/walk-network.json` 2.1MB、`data/geocode-index.json` 1.4MB）をリポジトリへコミットしている。リポジトリのライセンスはAGPL-3.0だが、この中身はODbL-1.0のデータベースであり、コードでないものが履歴に残る。Issue #165。あわせて、リポジトリへ焼いた生成物はOSMの更新から取り残され、更新のたびに全行の差分が出る。

## What Changes

- OSM由来の生成物をリポジトリから外し、起動時に `data/state/` へ生成する。`data/state/` はGit管理外とし、本番コンテナではボリュームで永続化する。**BREAKING** クローン直後は索引と徒歩ネットワークが無いため、`npm run prepare-data` を実行するまで地点検索と経路検索は失敗する。
- 生成物の再利用は、ファイルがあり、スキーマ版がコードと一致し、生成から30日以内で、入力（停留所、場所artifact）が変わっていないときだけ行う。`version`が違う場合は使い回さず再生成する。
- OSM抽出（133MB）は `data/state/cache/` へ置き、30日以内の取得物を再利用する。生成物を作り直すだけなら再取得しない。
- 生成に失敗したときは起動を中止する。直線距離や空の生成物で配信を始めない。
- テスト実行系は実データを読むテストの前に同じ生成手順を実行する。Quality Gateにも生成手順を置く。
- 過去のコミットから `data/walk-network.json` と `data/geocode-index.json` を `git filter-repo` で除去し、`dev` と `master`、タグ `v2.3.0` を書き換えてforce pushする。手順と確認は `docs/how-to/` に残す。
- 生成物の形式は版、生成日時、入力のダイジェストを持つ封筒へ広げる。`walk-network` の `version` を3、`geocode-index` の `version` を2にする。
- `data/destinations.json` は目録としてリポジトリに残す。掲載選択と徒歩距離は人間の判断であり、生成物ではない。

## Capabilities

### New Capabilities

- `osm-artifact-lifecycle`: OSM由来の生成物を、置き場所、再利用の条件、更新の手順、失敗時の扱いとともに定める。

### Modified Capabilities

- `walk-network`: 徒歩ネットワークの保持先をリポジトリから起動時の生成物へ変え、再利用の条件と形式の封筒を定める。
- `location-search`: 地点索引の保持先と生成の起点を変え、再利用の条件を定める。
- `transit-cache-lifecycle`: 起動時の準備に生成物を含め、生成の失敗で配信を始めない条件へ広げる。
- `test-infrastructure`: `npm test` が実データの生成物を必要とするテストの前に、同じ生成手順を走らせる。

## Impact

`src/lib/transit/walk-network.ts`、`src/lib/location/geocode-index.ts`、`src/app/api/geocode/route.ts`、`scripts/update-geocode-index.ts`、`scripts/update-walk-network.ts`、`scripts/lib/walk-network-build.ts`、`scripts/prepare-data.ts`（新規）、`package.json`、`.gitignore`、`.dockerignore`、`Dockerfile.prod`、`compose.prod.yml`、`scripts/global-setup.ts`、`.github/workflows/quality-gate.yml`、`docs/how-to/update-geocode-index.md`、`docs/how-to/update-walk-network.md`、`docs/how-to/docker-setup.md`、`README.md`、`openspec/specs/`、Git履歴。

依存パッケージの追加なし。起動時に外部（OSM抽出、位置参照情報）へ取得要求をするようになる。取得は生成物が古いか無いときだけ行う。
