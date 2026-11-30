# OSM由来の生成物の準備

住所・名前の検索と、経路検索の徒歩距離は、OSMの抽出から作る2つの生成物を使います。生成物はコードとライセンスが異なるため、リポジトリでは管理しません。起動の準備が `data/state/` へ作り、本番コンテナではボリュームに載せます。

## 生成物と取得物

| 種別 | パス | 用途 |
| --- | --- | --- |
| 地点索引 | `data/state/geocode-index.json` | 住所・名前の検索とGPSの逆引き |
| 徒歩ネットワーク | `data/state/walk-network.json` | 経路検索の徒歩距離と折れ線 |
| OSM抽出 | `data/state/cache/JP-13-latest.osm.pbf` | 2つの生成物の共通の入力 |
| 位置参照情報 | `data/state/cache/13101-24.0a.zip` | 地点索引の街区と番地 |
| 標高タイル | `data/state/cache/dem/` | 徒歩ネットワークの坂の判定 |

`data/state/` は `.gitignore` と `.dockerignore` に入れてあります。リポジトリのクローン直後は空です。

## 置き場所の変更

環境変数 `DATA_STATE_DIR` で置き場所を変えます。相対パスはリポジトリのルートから解決します。

```bash
DATA_STATE_DIR=/var/lib/kazaguruma npm run prepare-data
```

テストは `.jest/state` を使います。

## 作る条件

次の4つをすべて満たす生成物は、そのまま使います。1つでも欠ければ作り直します。

1. ファイルがある。
2. 封筒の `version` がコードの版と一致する。地点索引は3、徒歩ネットワークは4です。
3. `generatedAt` から30日以内である。
4. `inputsDigest` が、今の停留所と場所artifactの地点から作った値と一致する。

`inputsDigest` は、交通DBの停留所と、`public/generated/location-data.json` の地点のID・`walkMeters`・OSM要素から作ります。施設の追加、停留所の変更、施設が指すOSM要素の修正があれば、30日を待たずに作り直します。

OSM抽出、位置参照情報、標高タイルは、30日以内の取得物を再利用します。生成物を作り直すだけでは取り直しません。

```bash
# 条件に関係なく両方を作り直す
npm run prepare-data -- --force
```

## 起動時の流れ

`npm run dev` と `npm start` はGTFSの取込のあとに `npm run prepare-data` を実行し、そのあとでサーバを起動します。停留所はGTFSの取込のあとでしか確定しないため、この順序を変えません。

```
prisma generate
import-gtfs
prepare-data   <- 索引、そのあと徒歩ネットワーク
next start
```

生成に失敗したときは、`npm start` はサーバを起動せずに非ゼロで終わります。取得元のURLをエラーに含めます。古い生成物で配信を始めません。

## 生成物の中身

両方の生成物は先頭に封筒を持ちます。

- `version`: 形式の版。
- `generatedAt`: 生成した日時。
- `osmExtractAt`: 生成に使ったOSM抽出を取得した日時。
- `inputsDigest`: 入力のダイジェスト。

配列の要素は1行ずつ書き出します。生成日時だけが変わった場合は、内容が同じとみなして書き換えません。

## 個別の更新

片方だけを作り直すときは、次のコマンドを使います。

```bash
npm run update-geocode-index   # 地点索引だけ
npm run update-walk-network    # 徒歩ネットワークだけ
```

## 本番コンテナのボリューム

`compose.prod.yml` は `data/state` を名前付きボリュームに載せます。コンテナを作り直しても生成物と取得物が残り、初回だけ外部から取得します。

ボリュームを消すと、次の起動でOSM抽出を取得し直します。

```bash
docker compose -f compose.prod.yml down -v
```
