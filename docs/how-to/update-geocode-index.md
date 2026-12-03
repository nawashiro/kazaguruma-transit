# 地点索引の更新

住所・名前の検索とGPSの逆引きは、`data/state/geocode-index.json`の索引だけを使います。実行時に外部のジオコーディングサービスへ問い合わせません。索引は起動時に作られるため、普段は手で更新する必要がありません。

出典とライセンスは`/license`に掲載しています。加工元は位置参照情報（国土交通省）、OpenStreetMapの東京都抽出、場所データ、GTFSの停留所です。

## 更新手順

1. 場所データを先に最新にします。索引は場所の一覧を読むためです。

   ```bash
   npm run build
   ```

2. 索引を作ります。

   ```bash
   npm run update-geocode-index
   ```

   前回と同じ内容なら、コマンドは`索引に変更はありません`と報告し、ファイルを書き換えません。

3. 生成結果を確認します。

   ```bash
   node -e "const i=require('./data/state/geocode-index.json');console.log('街区',i.blocks.length,'名前',i.names.length,'生成',i.generatedAt,'抽出',i.osmExtractAt)"
   ```

4. 検索を確認します。開発サーバーを起動し、`えみふる`、`神田駅`、`霞が関1-1`を入力して候補が出ることを確かめます。

## 索引を作り直す契機

起動の準備は版・日数・入力を確かめ、食い違えば自動で作り直します。明示的に作り直すのは次の場合です。

- 公開データセットに施設が追加された。
- OSMで施設名や住所が修正された。
- 位置参照情報の新しい版が出た。このときは`scripts/update-geocode-index.ts`の`ISJ_URI`も更新します。

```bash
npm run prepare-data
```

## 出典の表記

索引の加工元を変えたときは、`src/lib/license/openDataLicenses.json`の説明も合わせて確認してください。
