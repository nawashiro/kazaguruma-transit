# Verification

実装の確認に使った測定と、その再現手順。数値は2026年12月3日に、この作業ツリーで測った。

## 画面

`npm run build`でビルドし、`npx next start -p 3100`で起動した3100番を、podmanの`localhost/kazaguruma-transit:verify`イメージ（Chrome 158、puppeteer 25.19）で`--network=host`を付け、ホストの3100番を開いて測った。ルビが有効なため、`dt`の文字列には読みが混ざる。行は`section[aria-labelledby="nearest-stop-heading"]`の`.list-row`を数えた。

測った施設は次の3件。警告のある例と、警告のない例を2件とった。

| 施設 | 最寄りのバス停 | 徒歩距離 | 道のりの警告 |
|---|---|---|---|
| 千鳥ヶ淵戦没者墓苑（`urn:uuid:019fa880-5cd5-71c8-ba28-7d86e104de84`) | 五味坂交番 | 621m | 階段と坂 |
| 神田寺（`urn:uuid:019fa880-5cd5-7851-97e2-3eee063f342b`） | 昌平童夢館入口 | 127m | なし |
| 麹町五丁目（`urn:uuid:019fa880-5cd5-7c84-9bcf-cac96174129f`） | 麹町五丁目 | 221m | なし |

| 確かめたこと | 警告あり（1280） | 警告なし（1280） | 警告あり（320） | 警告なし（320） |
|---|---|---|---|---|
| 行の数 | 4 | 3 | 4 | 3 |
| 道のりの行 | あり（96px） | なし | あり（208px） | なし |
| バス停の行の高さ | 73px | 73px | 73px | 73px |
| 徒歩距離の行の高さ | 73px | 73px | 92px | 73px |
| 徒歩経路の行の高さ | 128px | 128px | 132px | 132px |
| 横スクロール（`scrollWidth - clientWidth`） | 0 | 0 | 0 | 0 |
| U+3000「階段も勾配8%を超える坂もありません。」の文字列 | なし | なし | なし | なし |
| 「印刷する」ボタン | あり | あり | あり | あり |

警告のない2件は、どちらの幅でも道のりの行を持たない。警告のある1件は、これまでどおり4行を持ち、階段と坂のバッジを出す。ビルドした`.next`を`grep -rl "階段も勾配8%を超える坂もありません。"`で探しても、その文字列を持つファイルは無い。

## 紙面

3100番の`POST /api/pdf/location-access`へ、同じビルドで要求を2件送った。折れ線と座標は同じで、警告の有無だけが違う。

| 確かめたこと | 警告なし | 警告あり（階段と坂） |
|---|---|---|
| 応答 | `200`、`Content-Type: application/pdf` | `200`、`Content-Type: application/pdf` |
| ページ数 | 1 | 1 |
| 「道のり」の欄 | 無し | あり |
| 「階段も勾配8%を超える坂もありません。」 | 無し | 無し |
| 「この道には1つ以上の階段があります。」 | 無し | あり |

警告なしの紙面の本文は「千代田区役所 / 最寄りのバス停 / バス停 区役所前 / 徒歩距離 320m / 地図 / 帰属」で、徒歩距離の次が地図になる。

## 再現手順

```bash
npm run build
npx next start -p 3100
```

画面の測定は次のスクリプトを`/app`へ置いて実行した。ホストのChromeは共有ライブラリが足りないため、puppeteerを同梱した`localhost/kazaguruma-transit:verify`イメージで動かす。

```bash
podman run --rm --network=host \
  -v /tmp/measure2.mjs:/app/measure2.mjs:ro,z \
  localhost/kazaguruma-transit:verify /app/measure2.mjs
```
