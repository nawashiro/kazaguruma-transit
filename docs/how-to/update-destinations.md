# 目的地目録の更新

`data/destinations.json`は、ルートページに出す施設と、場所一覧の母集団を決める目録です。公開グラフの`urn:uuid:`をIDとして参照します。

## 前提

- `app-config.json`（開発中は`app-config.local.json`）に`datasetJsonLdUri`と`osmMirrorUri`を設定します。
- 交通DBに停留所を取り込んでおきます。徒歩圏の判定に使います。
- 徒歩ネットワークを最新にします。古い距離のままだと、施設一覧の警告と経路検索の結果が食い違います。

## 目録の再生成

```bash
npm run update-destinations
```

標準エラーに出たIDと、`data/destinations.json`の差分を確認します。そのあと`npm run build`を実行し、目録のIDと公開データが一致することを確かめてください。

コマンドは公開グラフとOSMタグミラーを取得し、750m以内のrecordを候補にします。新しい候補は`includeInRouteForm: false`で追加されるため、ルートページへ出すentryは`includeInRouteForm`を`true`に変えます。新しい候補が最初から掲載されることはありません。

## 報告の読み方

- `追加:` 新しい候補を`false`で追加した。
- `削除:` 掲載していないentryを目録から除いた。
- `掲載解除:` 掲載していたentryを目録から除いた。ルートページからも消える。

`掲載解除:`が出たら、停留所を変えたか、公開グラフからrecordが消えたかを確認してください。OSMの関連付けか名前を失っただけのentryは目録に残り、名前検索では引き続き選べます。

## 掲載entryを選んだあと

カテゴリ名は目録へ書きません。ビルドが公開グラフの`schema:DefinedTerm`から`gif-poi`コードで引きます。

コミットの前に`npm run build`を実行してください。目録と公開グラフが食い違えばビルドが失敗します。

OSMの関連付けか名前がない掲載entryは、ビルドを失敗させず、そのentryだけを外します。カテゴリを1つも参照しないentryも、警告を出して外します。外れた分だけ表示件数が減るため、ビルド後の`public/generated/location-data.json`で件数を確認してください。
