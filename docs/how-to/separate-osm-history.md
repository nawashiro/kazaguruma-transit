# 過去のコミットからOSM由来の生成物を除く

`data/walk-network.json` と `data/geocode-index.json` は2025年11月から2026年11月のあいだ、リポジトリで管理していました。この2つはOSM抽出からの派生物で、ライセンスはODbL-1.0です。コードのAGPL-3.0と混ぜたままにせず、履歴からも除きます。

作業は履歴を書き換えるため、取り消せません。実行する前に必ず退避します。

## 前提

- `git-filter-repo` を使います。`uvx git-filter-repo` で実行できることを確かめます。
- `dev` と `master` の両方へforce pushします。作業者には再クローンを依頼します。
- `git filter-repo` はすべてのコミットのIDを作り直します。すべてのタグもpushし直します。中身が変わるのは、2つの生成物を含む `v2.3.0` だけです。

## 除く対象

```
data/walk-network.json
data/geocode-index.json
```

`data/destinations.json` は除きません。掲載の選択と徒歩距離は人間の判断であり、生成物ではありません。

## 手順

1. すべてのブランチとタグを、1つの束に退避します。

   ```bash
   git bundle create ../kazaguruma-transit-before-osm-removal.bundle --all
   ```

2. 書き換えの前に、対象のファイルを含むコミットを数えます。

   ```bash
   git log --all --oneline -- data/walk-network.json data/geocode-index.json | wc -l
   ```

3. 現在のオブジェクトの大きさを記録します。

   ```bash
   git count-objects -vH
   ```

4. 履歴から2つのファイルを除きます。作業ツリーのファイルは消えますが、`data/state/` の生成物には触れません。

   ```bash
   uvx git-filter-repo \
     --path data/walk-network.json \
     --path data/geocode-index.json \
     --invert-paths \
     --force
   ```

5. 除けたことを確かめます。次の2つのコマンドは何も出力しません。

   ```bash
   git log --all --oneline -- data/walk-network.json data/geocode-index.json
   git rev-list --objects --all | grep -E 'data/(walk-network|geocode-index)\.json$'
   ```

6. オブジェクトの大きさが減ったことを、手順3の値と比べます。

   ```bash
   git count-objects -vH
   ```

7. リモートを設定し直します。`git-filter-repo` はリモートの設定を消すためです。

   ```bash
   git remote add origin git@github.com:nawashiro/kazaguruma-transit.git
   git remote add tangled nawashiro.dev@tangled.org:nawashiro.dev/kazaguruma-transit
   ```

8. ブランチとタグをforce pushします。`--all`と`--tags`は書き換えたすべてのブランチとタグを送ります。

   ```bash
   git push --force origin --all --tags
   git push --force tangled --all --tags
   ```

9. 手元に残った古い追跡ブランチを消します。`refs/remotes/origin` はforce push の前の位置を指したままです。

   ```bash
   git fetch --prune origin
   git fetch --prune tangled
   ```

10. 生成物を作り直します。履歴から除いたファイルは、起動の準備が `data/state/` に作ります。

   ```bash
   npm run prepare-data
   ```

11. 作業者へ再クローンを依頼します。既存のクローンは古い履歴を持つため `git pull` では追従できません。

    ```bash
    git clone https://github.com/nawashiro/kazaguruma-transit
    cd kazaguruma-transit
    git switch dev
    npm ci
    npm run prepare-data
    ```

## 書き換えを取り消す

退避した束から復元します。

```bash
git clone ../kazaguruma-transit-before-osm-removal.bundle restored
```

force push を済ませたあとは、リモートを元へ戻す必要があります。取り消す判断はforce push の前に行ってください。
