# 場所データの更新

「場所をさがす」の一覧は、ビルド時に`public/generated/location-data.json`へ書き出します。写真も同じビルドで取得し、`public/generated/location-images/`へWebPを作ります。

一覧に入るのは、目的地目録（`data/destinations.json`）の候補だけです。公開データセットに施設を足しても、目録を更新するまで一覧には出ません。

## 手順

1. リポジトリのルートでビルドします。

   ```bash
   npm run build
   ```

2. 場所の件数を確認します。

   ```bash
   node -e "const a=require('./public/generated/location-data.json');const l=a.sources.locations.flatMap(c=>c.locations);console.log('場所',l.length,'カテゴリ',a.sources.locations.length,'車いす',l.filter(x=>x.wheelchair).length,'写真',l.filter(x=>x.imageUri).length,'作者不明',l.filter(x=>x.imageUri&&!x.imageCreator).length,'派生画像',l.filter(x=>x.image).length,'徒歩距離',l.filter(x=>x.walkMeters!==undefined).length)"
   ls public/generated/location-images/*.webp | wc -l
   ```

   期待値は持ちません。前回のビルドと比べ、説明できる差だけを許してください。

3. 場所詳細を開きます。`/locations/location-detail/{encodeURIComponent(id)}`がHTTP 200で表示されることを確かめます。目録の候補にないIDは404になります。

## 件数がずれたとき

どこが変わったかを、公開データセット、OSM、目的地目録の順に確かめます。途中で止まる場合と止まらない場合があります。

ビルドは成功し、警告だけ出して先へ進みます。

- 目録の候補にないrecordは、そのrecordだけ一覧から外れます。
- OSMの関連付けか空でない`name`がないrecordは、そのrecordだけ外れます。
- カテゴリを1つも参照しないrecordは、件数を警告に出して一覧と経路フォームから外れます。
- 写真を取得できなかった件数を、最後にまとめて警告します。原寸URLへのフォールバックはしません。

ビルドが失敗します。

- 参照先のカテゴリtermがない。
- `gif-poi`コードが4桁でない、またはコードが重複する。
- 同じ場所IDが複数カテゴリに出て、内容が異なる。

## OSMとWheelMapでの修正

バリアフリー情報はOSMの`wheelchair`タグを`yes`・`limited`・`no`の3状態へ写像します。未設定と未知の値は「情報なし」として区別し、詳細では追加を促します。場所詳細の参照リンクからWheelMapかOpenStreetMapへ進み、OSM側でタグを直してください。

ビルドが読むミラーは月次更新です。直した内容が反映されるのは次のビルド以降になります。

## 公開データセットでの修正

掲載が減った、説明が出ないといった欠落は、アプリ側で旧データを残さず、公開データセットの`inputs/facilities.json`へ施設を足して戻します。カテゴリ語彙の追加・削除はビルドを失敗させるため、データセット側の`schema:DefinedTerm`を直します。
