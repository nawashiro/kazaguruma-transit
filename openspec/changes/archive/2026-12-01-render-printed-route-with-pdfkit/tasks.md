# Tasks

## 1. 依存とフォントの取得

- [x] 1.1 `package.json`に`pdfkit@0.21.0`を追加し、`puppeteer`を`dependencies`から`devDependencies`へ移し、`maplibre-gl`・`@react-pdf/renderer`・`pdf-lib`を削除する。`npm ci`が成功し、`npm ls pdfkit puppeteer maplibre-gl @react-pdf/renderer pdf-lib --depth=0`が意図した構成を返すことを確かめる
- [x] 1.2 `npm audit`でhighとcriticalが0件のままであることを確かめ、結果を作業記録に残す
- [x] 1.3 和文フォント3本（BIZUDGothic-Regular.ttf、BIZUDGothic-Bold.ttf、NotoSansCJKjp-Regular.otf）を取得して`data/state/cache/fonts/`へ置き、SHA-256を照合する処理を`scripts/lib/`に書く。design.mdの3つのハッシュと一致しないときに失敗する単体テストを先に書き、失敗を確認してから実装する
- [x] 1.4 取得物があるときは再取得しないことを、同じく単体テストで固定する（2回目の呼び出しで取得回数が増えない）
- [x] 1.5 `npm run build`の前にフォントを用意する処理を`scripts/prepare-data.ts`か`prebuild`へ繋ぎ、`npm run build`が通ることを確かめる

## 2. 折り返しと文字の描画

- [x] 2.1 禁則の文字集合と折り返しの純粋関数を`src/lib/pdf/`に置く。行頭に`、`と`」`が来ないこと、行末に`「`が来ないことを単体テストで先に書き、失敗を確認してから実装する
- [x] 2.2 紙面の幅を超える長い停留所名で、行が紙面の外へ出ないことを単体テストで固定する
- [x] 2.3 文字ごとにBIZ UDGothicとNoto Sans CJK JPを選ぶ処理を書き、`ệ喱內숙소`の5字がNotoへ落ち、他の文字がBIZ UDGothicになることを単体テストで確かめる
- [x] 2.4 書体を切り替えた行のベースラインが揃うことを、生成したPDFから文字の位置を取り出して確かめるテストを書く

## 3. 地図の合成

- [x] 3.1 緯度経度をタイル座標と画素へ移す計算を純粋関数として書き、既知の座標で値が合うことを単体テストで固定する
- [x] 3.2 表示範囲の決め方を書き、折れ線とマーカーのすべてが地図の内側に入ることを単体テストで確かめる。`printed-route-map`の「地図の表示範囲」のシナリオを写す
- [x] 3.3 タイルの取得に`kazaguruma-transit`を含む`User-Agent`を付け、取得物を7日以上再利用する処理を書く。取得回数とヘッダーを単体テストで固定する
- [x] 3.4 同時取得を4以下に制限することを単体テストで固定する
- [x] 3.5 タイルを貼り、徒歩の折れ線とマーカーを重ね、1チャンネルのグレースケールPNGにする処理を書く。出力のPNGが1チャンネルであることと、折れ線が2点に満たない区間で線を引かないことを単体テストで確かめる
- [x] 3.6 タイルを1枚でも取得できないときは例外を投げ、地図の欠けたPDFを組み立てないことを単体テストで固定する

## 4. 紙面の組版

- [x] 4.1 A4 2ページの骨格（用紙、余白、タグ付きPDF、`/Lang (ja-JP)`、文書の題名）を組み、生成したバイト列からページ数・用紙・言語・題名を確かめるテストを先に書いてから実装する
- [x] 4.2 1ページ目に日付、出発地と目的地の表記と住所、時刻、停留所、路線名、乗換、徒歩距離、警告、メモを組む。`printed-route-sheet`の「ルート情報の網羅」と「乗換の表現」のシナリオを写したテストを先に書き、失敗を確認してから実装する
- [x] 4.3 停留所名、時刻、路線名、警告の文字が12pt以上であることを、生成したPDFから文字の大きさを取り出して確かめるテストを書く
- [x] 4.4 メモが紙面の幅に収まらないとき、2行で切って省略記号を付けることを単体テストで固定する
- [x] 4.5 2ページ目に上下2枚の地図と、地図の上の見出し（役割と地名）を組む。上半分が出発地から乗車停留所、下半分が降車停留所から目的地であることを、生成したPDFの画像の位置と見出しの文字から確かめるテストを書く
- [x] 4.6 地図の下に「© OpenStreetMap contributors」と「ODbL-1.0」を組むことをテストで固定する
- [x] 4.7 地図に代替テキストとして始点と終点の名前を入れ、`Figure`の`/Alt`に日本語が出ることを生成したPDFから確かめる
- [x] 4.8 経路のないときは1ページだけを出し、地図のページを作らないことをテストで固定する
- [x] 4.9 1ページ目のすべての文字と区切り線が黒または灰色だけで組まれることを、生成したPDFの色空間から確かめる

## 5. APIの差し替え

- [x] 5.1 `/api/pdf/generate`からPuppeteerの起動と`page.pdf`を外し、新しい描画処理へ委ねる。既存の入力検証とレート制限、エラー応答の形を変えないことを、既存の`pdf-route-contract.test.ts`が通ることで確かめる
- [x] 5.2 地図の描画に失敗したとき、PDFを返さず日本語のエラーを返すことをAPIのテストで固定する。`pdf-map-failure.test.ts`を新しい契約へ書き換える
- [x] 5.3 地図の描画に25秒の上限を設け、超えたらエラー応答を返すことをテストで固定する
- [x] 5.4 応答の`Content-Type`と`Content-Disposition`、`Cache-Control`が現行と同じであることをテストで確かめる
- [x] 5.5 `route-html.ts`と`print-map.ts`、および`pdf-print-map-html.test.ts`と`print-map.test.ts`を削除し、`npm run test:unit`が通ることを確かめる

## 6. Chromeの撤去と表示の更新

- [x] 6.1 `Dockerfile.prod`と`Dockerfile.dev`からChromeと日本語フォントのインストール、`PUPPETEER_*`の環境変数を削除し、`compose.prod.yml`の該当箇所も消す。`docker compose -f compose.prod.yml config`が通ることを確かめる
- [x] 6.2 `scripts/setup-local-chrome.sh`と`docs/how-to/local-chrome.md`を削除し、`README.md`と`docs/how-to/docker-setup.md`からChromeとPDFの記述を新しい手順へ直す。記載のコマンドを実際に実行して確かめる
- [x] 6.3 `docs/how-to/docker-setup.md`に、PDFがChromeを要さないことと、地図がタイル配信元に依存することを書く
- [x] 6.4 `src/lib/license/openDataLicenses.json`からOpenFreeMapとOpenMapTilesを外し、BIZ UDGothicとNoto Sans CJK JPのOFL 1.1を加える。ライセンスのページと`licenses.route.contract.test.ts`が通ることを確かめる
- [x] 6.5 `src/lib/license/dependencyLicenses.ts`から`maplibre-gl`の外部依存の項目を外し、`pdfkit`が導入パッケージの一覧に出ることをテストで確かめる
- [x] 6.6 `__tests__/dependency-security.test.ts`から`puppeteer`の宣言下限の検査を外し、`devDependencies`にあることと、`dependencies`に無いことを確かめる形へ直す
- [x] 6.7 `__tests__/app-config-contract.test.ts`が`puppeteer`を禁止語として持つ箇所を確認し、公開設定に現れないという意図を保ったまま通るようにする

## 7. 統合確認

- [x] 7.1 経路のある検索結果から実際にPDFを生成し、2ページ・A4縦・`/Lang (ja-JP)`・`/Alt`あり・グレースケールであることをコマンドで確かめ、結果を作業記録に残す
- [x] 7.2 生成したPDFの2ページを画像に起こし、地図の注記が読めることと、1ページ目の文字が潰れていないことを目で確かめ、画像を作業記録に添える
- [x] 7.3 `npm run lint`、`npx tsc --noEmit --incremental false`、`npm run test:unit`、`npm run test:server`を通す
- [x] 7.4 白黒で印刷した想定で、道路と水域と注記を濃淡で見分けられることを確かめる
- [x] 7.5 本番イメージのビルドと、稼働コンテナでのPDF生成を未実施として記録する（`server-dependency-security`の要求に従う）

## Workflow follow-up

- レビューの条件を満たしたあと、この変更をアーカイブする。
- アーカイブ後の`openspec/specs/`を確認する。
