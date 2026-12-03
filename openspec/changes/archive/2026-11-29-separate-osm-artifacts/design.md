# Design

## Context

現状の生成物はビルド時と生成コマンドの両方から書かれ、`data/` 直下で追跡されている。`npm run start` と `npm run dev` は GTFSを取り込んでから `next start` を実行する。徒歩ネットワークは地点索引の町字ポリゴンを読むため、索引が先に要る。

```
npm run start
  prisma generate
  import-gtfs            -> prisma/.temp/data.db（停留所79件）
  next start
       /api/transit  -> data/walk-network.json（追跡, 2.1MB）
       /api/geocode  -> data/geocode-index.json（追跡, 1.4MB）
  （本番コンテナは npm prune --production 済み）
```

制約は三つ。生成物の入力に交通DBの停留所が要る。本番コンテナはファイルシステムを永続化しない。`osm-pbf-parser` は devDependencies にあり、`npm prune --production` で消える。

## Goals / Non-Goals

**Goals:**

- 生成物を追跡から外し、起動の一本の流れの中に置く。
- 生成物の再利用条件を1か所で判定し、何度でも起動し直せるようにする。
- 履歴からOSM由来の実体を消し、以後の混入を検査で防ぐ。

**Non-Goals:**

- 場所artifact（`public/generated/`）と目的地目録（`data/destinations.json`）の扱い。前者はすでにGit管理外で、後者は人間の判断を持つ入力である。
- 生成の並列化や差分更新。徒歩ネットワークの再生成は実測14.9秒で、起動の待ち時間として許容する。
- OSM抽出の差分取込（Overpassやローカル切り出し）。30日キャッシュの再利用で足りる。

## Decisions

### 生成の起点を起動時へ置く

`npm run dev` と `npm start` の GTFS取込の直後に `npm run prepare-data` を挟む。ビルドは生成物を作らない。

停留所が索引と徒歩ネットワークの入力であり、停留所はGTFS取込の後でしか確定しない。ビルド時に作ると、ビルドコンテナの交通DBと起動時の交通DBが二つになり、ずれても気づけない。起動時にすれば、停留所、索引、徒歩ネットワークが同じDBから一本の順序で決まる。

```
npm run start
  prisma generate
  import-gtfs
  prepare-data          <-- ここで索引 -> 徒歩ネットワーク
  next start
```

`Dockerfile.prod` の `npm run build` は現状のまま（場所artifactの生成のみ）。ビルドはネットワークに依存したままだが、OSM抽出と位置参照情報はビルドで取得しない。

### 置き場所は `data/state/`、環境変数で差し替える

```
data/state/
  geocode-index.json     生成物（版2）
  walk-network.json      生成物（v3）
  cache/
    JP-13-latest.osm.pbf 取得物
    13101-24.0a.zip      位置参照情報の取得物（新規にキャッシュする）
```

`.gitignore` と `.dockerignore` で `data/state/` を除外する。

状態の置き場所は `DATA_STATE_DIR` で差し替えられる。テストは `.jest/state` を指し、本番コンテナはボリュームを `data/state` に載せる。絶対パスとリポジトリ相対パスのどちらも受ける。

`compose.prod.yml` に名前付きボリュームを足し、`/app/data/state` へ載せる。`compose.yml`（開発）はホストの `./data/state` をそのまま使うので、ボリュームの指定を足さない。

### 再利用条件は一つの判定に集める

`scripts/lib/artifact-state.ts` に判定と封筒の読み書きを置き、索引と徒歩ネットワークの両方が使う。

| 条件 | 不一致のとき |
| --- | --- |
| ファイルがある | 作る |
| `version` がコードの定数と一致 | 作る |
| `generatedAt` から30日以内 | 作る |
| `inputsDigest` が今の入力と一致 | 作る |

三つ目と四つ目は片方だけでは足りない。入力が同じでも30日経てばOSMの更新を取り込む。入力が変われば30日を待たずに作り直す。

入力のダイジェストは交通DBの停留所（ID、緯度、経度）と、場所artifactの地点（ID、`walkMeters`）から作る。場所artifactを読めないときは、その印を混ぜて別のダイジェストにする。読めないまま古い索引を使い続けると、施設を足したのに検索に出ない状態が静かに残る。

バージョンが違う生成物を読み込んで使う案は採らない。`walk-network` のv3で `steep` を足す予定があり、古いバージョンを読むと警告が出ないまま坂を案内する。

### OSM抽出の取得物は30日使う

`ensureOsmPbf` の24時間を30日に変え、位置参照情報のZIPも同じ場所へキャッシュする。24時間のままだと、入力が変わった日の再起動で133MBを取り直す。位置参照情報は33KBで、取得のたびに版が変わるものではないが、起動を外部へ依存させないためにキャッシュする。

30日を超えた取得物は捨てて取り直す。取得物の日時は生成物の `osmExtractAt` に写し、どの抽出から作ったかを追えるようにする。

### 封筒は既存のトップレベル項目へ足す

```json
{
  "version": 3,
  "generatedAt": "2026-11-29T…",
  "osmExtractAt": "2026-11-29T…",
  "inputsDigest": "…",
  "nodes": [[…]],
  "edges": [[…]],
  "steps": [[…]]
}
```

`version` は既にトップレベルにあるため、封筒を入れ子にしない。索引も同じ形にする（`version` を1から2へ上げる）。1行1要素の書き出しは変えない。

### 起動の失敗は起動の失敗として扱う

`prepare-data` は取得、生成、書き出しのどこで失敗しても非ゼロで終わる。`npm start` は `&&` でつないでいるため、`next start` へ進まない。古い生成物を残して配信する案は採らない。坂の一覧が空のまま「坂がない」と案内する事故と同じ形になる。

書き出しは既存の一時ファイルと `rename` を使い、失敗したときに前回の生成物を壊さない。

### 個別コマンドは残し、共通の生成コマンドを用意する

`npm run update-geocode-index` と `npm run update-walk-network` は残す。両方を条件付きで作り直す入口として `npm run prepare-data` を足す。作業者が片方だけ直したいときに、もう片方まで作り直さない。

### テストは `pretest` で同じ生成を通す

`npm test` の `pretest` に `prepare-data` を置き、`DATA_STATE_DIR=.jest/state` を指す。`jest.setup.js` も同じ既定値を持つため、単体テストは実データを読む5つのスイート（`geocode-address-search`、`stop-access`、`pdf-route-contract`、`stop-radius-listing`、`geocode-route`）を含めて動く。

テスト用に索引の代用品を埋め込む案は採らない。住所検索のテストは全街区が自分自身に解決することを見ており、生成物が壊れたら落ちることに意味がある。

CIはキャッシュが効かない初回に133MBを取りに行く。`actions/cache` で `data/state/cache` を30日で回す。取得に失敗したらテストを落とす。ここでスキップすると、実データを見ないまま緑になる。

### 履歴は `git filter-repo` で2ファイルだけ消す

`data/walk-network.json` と `data/geocode-index.json` を全コミットから除去する。`data/destinations.json` は残す。掲載選択と徒歩距離は人間の判断であり、OSMのnameはUUIDに対する表示用の控えである。

書き換えの対象は `dev` と `master`、タグ `v2.3.0`。`v2.3.0` より前のタグはこの2ファイルを持たないが、`v2.3.0` は持つ。

手順は `docs/how-to/separate-osm-history.md` に残す。`uvx git-filter-repo` を使い、実行前に `git bundle create` で退避する。force push の後、作業者へ再クローンを求める。

## Risks / Trade-offs

- [起動にネットワークが要る] 生成物が無い初回起動は、OSM抽出133MBと位置参照情報を取得する。→ 2回目以降は30日キャッシュで取得しない。取得に失敗したら起動を止め、ログに取得元を出す。ボリュームを消すと次の起動で再取得になる。
- [起動時間が伸びる] 生成物を作り直す起動は、実測で索引21.6秒、徒歩ネットワーク14.9秒、PBF取得を含めると数分になる。→ 通常の再起動は条件を満たすため生成しない。`next start` の前なので配信は始まらない。
- [`osm-pbf-parser` が本番に残らない] devDependencies のままだと、`npm prune --production` の後で起動時の生成が失敗する。→ dependencies へ移す。Quality Gate の production ビルドでも同じ経路を通るため、テストで検出できる。
- [ビルドと起動で設定がずれる] `npm run build` は `app-config.json`（本番）を読み、起動時の生成は `NODE_ENV` で解決する。→ どちらもコンテナ内で `NODE_ENV=production` のため同じファイルを読む。ずれるのは開発機で `APP_CONFIG_ENV` を変えたときだけであり、`inputsDigest` に場所artifactの内容が入るため生成物は作り直される。
- [履歴の書き換えで作業者の手元が壊れる] → 実行前に全ブランチを `git bundle` で退避し、force push 後の再クローン手順を文書に書く。書き換え後に `git log --all -- data/walk-network.json` が空であることを確認する。
- [30日の鮮度ではOSMの修正が遅れる] → 作業者は `npm run prepare-data -- --force` で即時に作り直せる。
- [`route-slope-warning` との衝突] 進行中の変更は徒歩ネットワークをv3にして `steep` を足し、ビルド時の生成を前提にしている。→ 本変更を先に反映し、v3を本変更が占める。坂の変更はv4へ上げ、起動手順を `prepare-data` に合わせる。

## Migration Plan

1. コードを反映する。`data/state/` を無視し、起動とテストの経路に `prepare-data` を入れる。
2. 作業機で `DATA_STATE_DIR` を既定のまま `npm run prepare-data` を実行し、索引と徒歩ネットワークが `data/state/` に出ることを確認する。
3. `data/walk-network.json` と `data/geocode-index.json` を追跡から外すコミットを作る。
4. 全ブランチを `git bundle` で退避し、`uvx git-filter-repo` で2ファイルを履歴から除去する。
5. `dev`、`master`、タグ `v2.3.0` をforce pushする。両方のリモート（GitHub、Tangled）へ送る。
6. `git log --all -- data/walk-network.json data/geocode-index.json` が空であり、`git count-objects -vH` のサイズが減ったことを確認する。
7. 本番は `docker compose -f compose.prod.yml up --build -d` で作り直し、ボリュームの初回生成をログで確認する。

ロールバックではコードを戻し、`data/state/` の生成物を消す。履歴の書き換えは戻せないため、退避した `git bundle` から復元する。
