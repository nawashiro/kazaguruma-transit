# Proposal

## Why

PDFの生成は、いまヘッドレスChromeをPuppeteerで起動し、組んだHTMLを印刷させている。生成のたびに1.4GBのChromeを抱えることになり、DockerイメージにはChrome一式の共有ライブラリと日本語フォントを入れている。Puppeteerの更新に追従するたびに、印刷の見た目が変わらないかを人が確かめるしかない。

紙面の内容も、いまのままでは足りない。地図は1ページ目の本文に挟まったまま小さく、白黒で刷ると道路と注記の濃淡が潰れる。Issue [#144](https://github.com/nawashiro/kazaguruma-transit/issues/144)は、ブラウザを外し、A4の2枚（1枚目は経路本文、2枚目は徒歩経路の地図）に組み直すことを求めている。

## What Changes

- PDFの描画をPuppeteerから `pdfkit` に置き換える。HTMLを組んで印刷する工程をなくし、A4の座標へ直接描く。
- **BREAKING**（紙面）: PDFはA4縦の2ページになる。1ページ目はルート情報、2ページ目は徒歩経路の地図。1ページ目だけを印刷しても、両面印刷しても読める構成にする。
- 1ページ目の内容をWebの結果ページと揃える。地点、時刻、路線、乗換、徒歩距離とメモを、見出しと表で組む。
- 2ページ目の地図を、OpenStreetMapのラスタタイルから `sharp` で貼り、徒歩の折れ線とマーカーを重ねてモノクロにする。OpenFreeMapのベクタタイルとMapLibreの依存を外す。
- 地図は上半分が出発地から乗車停留所まで、下半分が降車停留所から目的地までとする。
- 和文はBIZ UDGothic（ユニバーサルデザインフォント、OFL）で組み、字面の欠ける文字だけNoto Sans CJK JPへ落とす。フォントはビルド時に取得してキャッシュし、SHA-256で固定する。
- PDFはタグ付きPDFとし、地図に代替テキスト、文書に言語`ja-JP`を付ける。いまのChromeが出力しているのと同等のアクセシビリティを保つ。
- `puppeteer`、`maplibre-gl`、`@react-pdf/renderer`、`pdf-lib` を依存から外す。`puppeteer`は開発時のコントラスト検査とスキップリンク検査だけで使うため、`devDependencies` へ移す。
- DockerイメージからChromeと日本語フォントのインストールを削除する。

## Capabilities

### New Capabilities

- `printed-route-sheet`: 印刷用PDFの1ページ目に載せるルート情報の内容と体裁を定める。Webの結果ページと同じ情報を、モノクロの紙面で読める形に組む。

### Modified Capabilities

- `printed-route-map`: 地図の描画元をOpenFreeMapのベクタタイルとMapLibreから、OpenStreetMapのラスタタイルと自前の描画へ変える。2ページ目に上下2枚を置く構成、モノクロの作り方、帰属表示、失敗時の応答を改める。
- `route-search-results`: PDFの出力形式を「既存形式」として固定している箇所を、`printed-route-sheet` と `printed-route-map` が定める紙面へ委ねる。経路本文、メモ連携、ルビ切替後の出力はそのまま保つ。
- `server-dependency-security`: PDF地図のmaplibre-glに対する修正版の要求と、PDF生成用Chromeの実バージョン確認の要求を外す。代わりに、PDF描画の依存と地図タイルの取得元に対する条件を定める。
- `dependency-maintenance`: 依存更新の後に「PDFの内容と用紙設定を維持する」と定めている箇所を、紙面の仕様を参照する形に変える。

## Impact

- `src/app/api/pdf/generate/route.ts`: Puppeteerの起動と印刷をやめ、PDFの生成を新しい描画処理へ委ねる。エラー応答の形は保つ。
- `src/lib/pdf/`: `route-html.ts`（HTML文字列の組み立て）と `print-map.ts`（MapLibreの注入）を廃し、紙面の組版、地図の合成、フォントの解決、禁則折り返しを置く。
- `package.json`、`package-lock.json`: `pdfkit` を追加し、`puppeteer` を開発依存へ移す。`maplibre-gl`、`@react-pdf/renderer`、`pdf-lib` を削除する。
- `next.config.ts`: `sharp` をサーバー外部パッケージとして扱うかを確認する。現状は既に依存にある。
- `Dockerfile.prod`、`Dockerfile.dev`、`compose.prod.yml`: Chromeと日本語フォントのインストール、`PUPPETEER_*` の環境変数を削除する。
- `scripts/setup-local-chrome.sh`、`docs/how-to/local-chrome.md`: 用途がPDFと地図の検証だったため削除する。`README.md` の記述を直す。
- `scripts/lib/`: フォントの取得とSHA-256の照合を、既存のOSM抽出と同じキャッシュの作法で足す。
- `src/lib/license/`、`src/app/license/page.tsx`: BIZ UDGothicとNoto Sans CJK JPのOFL、地図タイルの出典を載せる。OpenFreeMapとOpenMapTilesを外す。
- テスト: `src/app/api/__tests__/pdf-map-failure.test.ts`、`pdf-print-map-html.test.ts`、`src/lib/pdf/__tests__/print-map.test.ts` を紙面と地図の新しい契約へ置き換える。PDFのバイト列からページ数、用紙、言語、代替テキスト、モノクロを確かめる検査を足す。
- 影響を受けない: 経路検索、GTFS取込、Nostr、地点詳細、Webページ上の地図リンク。
