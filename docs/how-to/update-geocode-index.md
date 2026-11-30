# 地点索引の更新

住所・名前の検索とGPSの逆引きは、`data/state/geocode-index.json` に置いた索引だけを使います。実行時に外部のジオコーディングサービスへ問い合わせません。

索引はOSM抽出から作る派生物で、ライセンスがコードと異なるため、リポジトリでは管理しません。`data/state/` はGit管理外で、本番コンテナではボリュームに載せます。生成の条件と置き場所は[OSM由来の生成物](prepare-data.md)を参照してください。

## 出典

| データ | 提供元 | ライセンス | 用途 |
| --- | --- | --- | --- |
| 位置参照情報（街区レベル、千代田区） | 国土交通省 | 公共データ利用規約（第1.0版） | 番地の解決と住所の逆引き |
| OpenStreetMap 東京都抽出 | OpenStreetMap contributors | ODbL-1.0 | 名前索引（施設・駅・公園など） |
| 場所artifact | 公開データセット | CC0 1.0 | 名前索引（区の施設） |
| GTFS 停留所 | 日立自動車交通 | CC BY 4.0 | 名前索引（バス停） |

- 位置参照情報: `https://nlftp.mlit.go.jp/isj/`
- OSM抽出: `https://osm.download.movisda.io/admin/JP-13-latest.osm.pbf`
- ライセンス表示は `/license` に掲載しています。

## 更新手順

1. 場所artifactが最新であることを確認します。索引はartifactを読むため、施設を追加したら先に場所データを更新します。

   ```bash
   npm run build
   ```

2. 索引を生成します。

   ```bash
   npm run update-geocode-index
   ```

3. 生成結果を確認します。

   ```bash
   node -e "const i=require('./data/state/geocode-index.json');console.log('街区',i.blocks.length,'名前',i.names.length,'生成',i.generatedAt,'抽出',i.osmExtractAt)"
   ```

   索引の内容が前回と同じ場合、コマンドは `索引に変更はありません` と報告し、ファイルを書き換えません。`generatedAt` だけが変わることを理由に差分は出ません。

4. 検索を確認します。開発サーバーを起動し、`えみふる`、`神田駅`、`霞が関1-1` を入力して候補が出ることを確かめます。

## OSM抽出のキャッシュ

OSM抽出は133MBあるため、`data/state/cache/JP-13-latest.osm.pbf` に取得物を置き、30日以内なら再利用します。`data/state/` はGit管理外です。同じ抽出は[徒歩ネットワークの更新](update-walk-network.md)でも使います。

位置参照情報のZIP（33KB）も `data/state/cache/` に置き、同じく30日再利用します。

取得をやり直すときは、キャッシュを消してから実行します。

```bash
rm -rf data/state/cache
npm run update-geocode-index
```

手元のPBFを使うときは `GEOCODE_OSM_PBF` にパスを指定します。

```bash
GEOCODE_OSM_PBF=/path/to/JP-13-latest.osm.pbf npm run update-geocode-index
```

## 索引の中身

- `version`: 形式の版。現在は3です。
- `generatedAt`: 索引を生成した日時。
- `osmExtractAt`: 生成に使ったOSM抽出を取得した日時。
- `inputsDigest`: 停留所と場所artifactの地点（ID・徒歩距離・OSM要素）から作った入力のダイジェスト。値が変われば索引を作り直します。
- `blocks`: 位置参照情報の街区代表点。町名・丁目・街区符号・座標を持ちます。
- `names`: 名前索引。`name` と別名（`official_name`、`alt_name`、`short_name`、`name:ja`）、座標、種別を持ちます。名前と街区がOSM要素を一つに指すときは、`osmElement`（種別とID）と、要素の`wheelchair`タグ（`yes`・`limited`・`no`）も持ちます。`wheelchair`のそれ以外の値は持たせません。
- `boundary`: 町字ポリゴン。千代田区の内外を判定し、逆引きの対象を区外へ広げません。
- `source`: 出典。

配列の要素は1行ずつ書き出します。1行のJSONでは差分が全体の置換になり、どの地点が変わったかをレビューできないためです。git のリポジトリサイズへの影響はありません（圧縮チャンク単位で差分を取るため）。

道路・鉄道線・水路・行政境界などの線形要素は、駅を除いて名前索引に含めません。

## 候補のOSM要素の決め方

候補の`osmElement`は、次の順で決めます。

1. 場所artifactの施設レコードが同じ名前・街区のOSM要素を指していれば、その要素を使います。同じ要素を二つの施設が指していたら、生成は失敗します。
2. 指すレコードがなく、名前と街区に対応するOSM要素が一つだけなら、その要素を使います。
3. どちらでもなければ、候補は要素を持ちません。結果ページは目的地を座標としてのみ扱い、施設情報を表示しません。

同じ施設名が`node`と`way`の両方にある場合（例: 千代田区役所）、施設レコードの指定がどちらを正とするかを決めます。施設データを更新したら、索引も作り直してください。

## 出典の表記

索引を加工して作ったことを、ライセンスページの説明文に記載しています。索引の内容を変えた場合は、`src/lib/license/openDataLicenses.json` の説明も合わせて確認してください。

## 索引が古い場合

索引は生成時点のスナップショットです。起動の準備は、版・30日・入力のダイジェストを確かめ、食い違えば作り直します。次のような場合は `npm run prepare-data` で明示的に作り直してください。

- 公開データセットに施設が追加された
- OSMで施設名や住所が修正された
- 位置参照情報の新しい版が出た（`scripts/update-geocode-index.ts` の `ISJ_URI` を更新）

索引が壊れている、または存在しない場合、`/api/geocode` は500を返します。外部サービスへは問い合わせません。索引が無いのは起動の準備を経ていない場合です。`npm run prepare-data` を実行してください。

## 地点検索の徒歩距離

`/api/geocode` は、検索候補と逆引きの応答に最寄り停留所までの徒歩距離（メートル、`walkMeters`）を加えます。距離は索引に保存せず、実行時に `data/state/walk-network.json` と交通DBの停留所から求めます。経路検索の停留所選択と同じ徒歩ネットワークを使います。

徒歩ネットワークを読み込めない、または停留所を読めないときは、`walkMeters` を付けずに地点検索そのものは成功させます。距離を知らせられないことより、地点を選べないことの方が困るためです。

`data/state/`（生成物と取得物）はGit管理外です。索引も133MBの生データも追跡しません。
