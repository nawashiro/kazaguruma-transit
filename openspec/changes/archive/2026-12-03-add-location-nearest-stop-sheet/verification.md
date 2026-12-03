# Verification

実装の確認に使った測定と、その再現手順。数値は2026年12月3日に、この作業ツリーで測った。

## 画面

`/locations/location-detail/[id]`をビルドして起動し、Chromeで開いて要素の矩形を測った。podmanの`localhost/kazaguruma-transit:verify`イメージ（Chrome 158、puppeteer 25.16）を`--network=host`で動かし、ホストの3100番のサーバーを開いた。

測った場所は`urn:uuid:019fa880-5cd5-71c8-ba28-7d86e104de84`（千鳥ヶ淵戦没者墓苑、徒歩621メートル、階段と坂あり）。警告のバッジがもっとも多く並ぶ例である。

| 確かめたこと | 1280 CSS px | 320 CSS px |
|---|---|---|
| 欄の幅 | 864px | 288px |
| 横スクロール（`scrollWidth - clientWidth`） | 0 | 0 |
| 見出しの文字 | 20px | 20px |
| dtの文字 | 16px | 16px |
| バス停の行の高さ | 73px | 73px |
| 徒歩距離の行の高さ | 73px | 92px |
| 道のりの行の高さ | 96px | 208px |
| 徒歩経路の行の高さ | 128px | 132px |
| 「バス停から遠い」のバッジ | 高さ28px、折り返しなし | 高さ28px、折り返しなし |
| 「階段」「坂道」のバッジ | 高さ28px、折り返しなし | 高さ28px、折り返しなし |
| 徒歩経路のリンク | 高さ44px、16px | 高さ48px、16px |
| 「印刷する」 | 高さ44px、16px、角丸は画面の主要ボタンと同じ | 同左 |

節の並びは車いす情報（上端583px）→ 基本情報（930px）→ 最寄りのバス停（1228px）→ 支援のお願い（1825px）で、「ここへ行く」は最寄りのバス停の後にある。要求のとおり、基本情報のすぐ後である。

画面写真はリポジトリに含めない（既存の検証記録と同じ扱い）。320 CSS pxでは、バッジは折り返さず、説明文とリンクだけが折り返す。ルビを有効にした状態でも、バッジの文言は1行のままである。

## 操作

1280 CSS pxの画面で「印刷する」を押し、`POST /api/pdf/location-access`が`200`・`Content-Type: application/pdf`で返ることを確かめた。ダウンロードの開始まで動く。

## 紙面

同じビルドのAPIへ、徒歩距離640メートル・階段ありの要求を送った。

| 確かめたこと | 結果 |
|---|---|
| 応答 | `200`、`Content-Type: application/pdf` |
| ページ数 | 1 |
| `Content-Disposition` | `access_昌平童夢館入口_to_昌平童夢館.pdf` |
| 行の順と位置（pt、紙面の上端から） | 施設名44.0 → 最寄りのバス停94.0 → バス停127.7 → 徒歩距離167.5 → 遠さの警告201.3 → 道のり231.0 → 階段264.8 → 地図の見出し316.6 → 地図316.6〜762.5 → 帰属790.1 |
| 地図の枠 | 幅547.28pt、高さ445.73pt、左端24pt（余白と同じ） |
| 地図の画素 | 1536×1251、`DeviceGray`（1チャンネル） |
| 帰属の下端 | 806.5pt。余白の内側（817.89pt）に収まる |
| 構造 | `H1`1、`H2`2、`P`4、`Figure`1、文書の言語`ja-JP` |
| 地図の代替テキスト | 「バス停 昌平童夢館入口 から 昌平童夢館 までの徒歩経路の地図。始点は停留所の印、終点は地点の印で示す。」 |

地図の画像はPDFから取り出し、停留所のバスの印と施設のピンの印が両方写り、その間を実線が結ぶことを目で確かめた。停留所と施設は道1本ぶん離れており、地図はその範囲を枠の9割ほどに広げている。版面の合成図もリポジトリに含めない。行の位置、地図の枠、帰属の下端は上の表の数値で確かめられる。

`openspec/specs/printed-route-sheet`の2ページの紙面（`POST /api/pdf/generate`）も、同じビルドで2ページのPDFを返すことを確かめた。文字組みを`typography.ts`へ移した影響は、既存の`src/lib/pdf/__tests__/route-sheet.test.ts`が版面・時刻の位置・警告の枠・地図の寸法で確かめている。

## 再現手順

1. `.next`は既存のサーバーが使っているため、`next.config.ts`の`distDir`を一時的に`process.env.NEXT_DIST_DIR || ".next"`へ替え、`NEXT_DIST_DIR=.next-verify npx next build`で別の場所へビルドする。測り終えたら`distDir`の行を戻す。
2. `NEXT_DIST_DIR=.next-verify PORT=3100 npx next start`で起動する。
3. 画面は`podman run --rm --network=host -v "$PWD/.verify-measure.mjs:/app/.verify-measure.mjs:ro,Z" -e BASE_URL=http://127.0.0.1:3100 localhost/kazaguruma-transit:verify bash -lc 'cd /app && node .verify-measure.mjs'`で測る。puppeteerは`/usr/bin/google-chrome-stable`を指す。
4. 紙面は`curl -X POST http://127.0.0.1:3100/api/pdf/location-access -H 'Content-Type: application/json' -d '<要求>'`で受け取る。
5. 行の位置と地図の枠は`src/lib/pdf/test-support/pdf-inspect.ts`の`extractText`・`imagePlacements`で読む。画像は`/Subtype /Image`から`FlateDecode`と`Predictor 15`を解いて取り出す。`pdftoppm`は`localhost/pdfr:verify`イメージにある。

## 検査

- `npm run test:unit`：268スイート、2330件。すべて通過。
- `npx tsc --noEmit`：エラーなし。
- `npx next lint`：この変更で足したファイルの警告は0。残る5件は既存ファイルのもので、変更前からある。
- `openspec validate add-location-nearest-stop-sheet --strict`：警告なし。
