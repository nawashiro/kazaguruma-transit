# 徒歩ネットワークの更新

経路検索の徒歩距離は、`data/state/walk-network.json` に置いた歩行ネットワークを使います。直線距離に係数を掛ける近似は使いません。

ネットワークはOSM抽出から作る派生物で、ライセンスがコードと異なるため、リポジトリでは管理しません。`data/state/` はGit管理外で、本番コンテナではボリュームに載せます。生成の条件と置き場所は[OSM由来の生成物](prepare-data.md)を参照してください。

## 出典

| データ | 提供元 | ライセンス | 用途 |
| --- | --- | --- | --- |
| OpenStreetMap 東京都抽出 | OpenStreetMap contributors | ODbL-1.0 | 歩行可能な道のネットワーク |
| 標高タイル（基盤地図情報 数値標高モデル） | 国土地理院 | 公共データ利用規約（第1.0版） | 勾配8%超の坂の判定 |

- OSM抽出: `https://osm.download.movisda.io/admin/JP-13-latest.osm.pbf`
- 標高タイル: `https://cyberjapandata.gsi.go.jp/xyz/dem5a_png/15/{x}/{y}.png`（値がない画素は`dem_png`のズームレベル14で補います）
- 標高タイルは地理院タイル一覧の「基本測量成果以外で出典の記載のみで利用可能なもの」に分類されます。測量法29条と30条の承認申請は要らず、出典の明示だけで使えます。
- 国土地理院の標高タイルを加工して作成しています。
- 基盤地図情報のダウンロードサービスから落とす生ファイルは基本測量成果であり、測量法30条の使用承認が要ります。この生成はタイルだけを読むため、生ファイルへ切り替えるときは承認の要否を確認してください。
- 地点索引と同じ抽出を使います。詳細は[地点索引の更新](update-geocode-index.md)を参照してください。
- ライセンス表示は `/license` に掲載しています。

## 更新手順

1. 地点索引が最新であることを確認します。徒歩ネットワークは索引の町字ポリゴンを読むため、先に索引を更新します。

   ```bash
   npm run update-geocode-index
   ```

2. ネットワークを生成します。

   ```bash
   npm run update-walk-network
   ```

3. 生成結果を確認します。

   ```bash
   node -e "const n=require('./data/state/walk-network.json');console.log('ノード',n.nodes.length,'エッジ',n.edges.length,'階段',n.steps.length,'生成',n.generatedAt,'抽出',n.osmExtractAt)"
   ```

   内容が前回と同じ場合、コマンドは `徒歩ネットワークに変更はありません` と報告し、ファイルを書き換えません。封筒だけが変わっても書き換えません。

4. 経路検索を確認します。開発サーバーを起動し、徒歩時間と使用停留所が表示されることを確かめます。

## 取得物のキャッシュ

OSM抽出は133MBあるため、`data/state/cache/JP-13-latest.osm.pbf` を地点索引と共用します。30日以内の取得物を再利用します。`data/state/` はGit管理外です。

標高タイルは`data/state/cache/dem/`へ置きます。こちらも30日以内の取得物を再利用します。`DATA_STATE_DIR`を変えたときは、標高タイルも新しい置き場所へ取り直します。

手元のPBFを使うときは `GEOCODE_OSM_PBF` にパスを指定します。

```bash
GEOCODE_OSM_PBF=/path/to/JP-13-latest.osm.pbf npm run update-walk-network
```

## ネットワークの中身

- `version`: 形式の版。現在は4です。
- `generatedAt`: ネットワークを生成した日時。
- `osmExtractAt`: 生成に使ったOSM抽出を取得した日時。
- `inputsDigest`: 停留所と場所artifactの地点から作った入力のダイジェスト。値が変われば作り直します。
- `nodes`: `[OSMノードID, 緯度×10^6, 経度×10^6]` の配列。
- `edges`: 両端のOSMノードIDの組 `[a, b]` の配列。長さは座標から計算します。
- `steps`: `edges`のうち階段であるものの組 `[a, b]` の配列。`edges`の部分集合です。
- `steep`: `edges`のうち勾配8%超の坂を含むものの組 `[a, b]` の配列。`edges`の部分集合です。
- 対象範囲: 千代田区の町字ポリゴンの内側、またはいずれかの停留所から300メートル以内
- 残す範囲: 最大の連結成分だけ

`steps`は、`highway=steps`の道が作るエッジです。ただし`conveying=yes`の道は動く歩道として扱い、含めません。歩いて登る階段と動く歩道では、歩行の負担が違うためです。`ramp:wheelchair=yes`は階段から外しません。階段の横にスロープがあることを示すタグであり、そのエッジ自体を車いすで通れる保証にならないためです。

`steps`を`edges`と別の配列にしているのは、エッジの行を変えないためです。エッジの行に階段の真偽値を足すと、既存の全行が差分になり、階段の付け替えだけを見分けられなくなります。

`steep`は、道に沿った20メートル以上の区間で、両端の標高差の絶対値が区間長の8%を超えるエッジです。国交省「ほこナビ」が車いすの支障線とする8%に合わせています。標高は国土地理院の標高タイル（5mメッシュ。値がない画素は10mメッシュ）から読みます。

DEMの格子は5mで、OSMのノード間隔は1mを下回ることもあります。1エッジの標高差をそのまま長さで割ると、格子の段差が数百%の勾配として現れます。そこで道に沿った20メートルの窓で平均してから判定し、窓を1ノードずつずらします。

階段の道、トンネルの道、橋の道は坂の判定から外します。階段は階段の警告が担い、トンネルは地表の標高を拾い、橋は橋の下の地形と橋面の標高が混ざるためです。全長が20メートルに満たない道も判定しません。

エッジの長さを保存しないのは、座標と長さが食い違う余地を残さないためです。ノードを通し番号ではなくOSMノードIDで書くのは、ノードが1つ増えただけで全行が差分になるのを避けるためです。

配列の要素は1行ずつ書き出します。1行のJSONでは差分が全体の置換になり、どの道が変わったかをレビューできないためです。

## artifactのversion

`version`は4です。version 3以前のartifactは`steep`を持たないため、読み込みに失敗します。コードを更新したら、`npm run prepare-data` か `npm run update-walk-network` でartifactを作り直してください。

## 使うhighway

`footway`、`pedestrian`、`path`、`steps`、`living_street`、`residential`、`service`、`unclassified`、`tertiary`、`secondary`、`primary`、`track`、`corridor`、`crossing` を使います。`foot=no`、`access=no`、`access=private`、`construction`、`area=yes` は除外します。

## ネットワークが読めない場合

`data/state/walk-network.json` がない、または形式が不正な場合、`/api/transit` の経路検索はエラーを返します。直線距離による判定へは切り替えません。切り替えると、artifactの更新漏れが精度の低い答えとして静かに現れ、気づけなくなるためです。
