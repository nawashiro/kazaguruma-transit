# 検証

ブラウザ検証は、ビルド済みの成果物をポート3300の`next start`で配信し、Podmanのrootlessコンテナ（`docker.io/library/node:22-bookworm`）で測った。コンテナにはDebianのChromium 156.0.8078.114とNoto CJKフォントを入れた。ホストの共有ライブラリ`libatk-1.0.so.0`が無く、ホストのChromeは起動しないため。

```
podman run --rm --network=host -v "$PWD":/app -w /app \
  -e CHROME_PATH=/usr/bin/chromium \
  -e LIGHTHOUSE_BASE_URL=http://127.0.0.1:3300 \
  -e LIGHTHOUSE_ROUTES=/usage,/beginners-guide \
  -e LIGHTHOUSE_CHROME_FLAGS="--headless=new --no-sandbox --disable-dev-shm-usage --disable-gpu" \
  docker.io/library/node:22-bookworm npx tsx scripts/accessibility-audit.ts --strict
```

## アクセシビリティ監査

Lighthouse 13.4.1。`--strict`で、スコアが1.0未満なら失敗する設定。

| ルート | accessibility | color-contrast | 失敗した項目 |
|---|---|---|---|
| `/` | 1.00 | 1.00 | なし |
| `/usage` | 1.00 | 1.00 | なし |
| `/beginners-guide` | 1.00 | 1.00 | なし |
| `/locations` | 1.00 | 1.00 | なし |
| `/award` | 1.00 | 1.00 | なし |
| `/license` | 1.00 | 1.00 | なし |
| `/login` | 1.00 | 1.00 | なし |

レポートは`artifacts/lighthouse/`に置いた。リポジトリには含めない。

## スキップリンクの巡回

`scripts/__tests__/skip-link-targets.test.mjs`を同じコンテナで実行した。`PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium`でシステムのChromiumを指した。テーマ2種（cupcake、dark）と幅4種（320、390、1024、1440 CSS px）の組み合わせで通った。スキップリンクはヘッダーの操作要素を覆わず、`#main-content`へ到達する。横スクロールも出ない。

## 案内ページの実測

Puppeteerで幅4種（320、390、1024、1440 CSS px）を測った。

| 画面幅 | 横スクロール | 見出しh1 | 目次リンク | 本文の文字サイズ |
|---|---|---|---|---|
| 320 | なし（320 = 320） | 1 | 6件（`/usage`は5件） | 16px |
| 390 | なし | 1 | 同上 | 16px |
| 1024 | なし | 1 | 同上 | 16px |
| 1440 | なし | 1 | 同上 | 16px |

目次の各リンクは、選ぶと対応する節へ移動する。`/usage`の最初の項目で、`window.scrollY`が動き、節の見出しが画面の先頭（`top: 0`）に来たことを確かめた。

画像は実寸の縦横比を保った。`/usage`の3枚は、320 CSS pxで240×426（元は300×533）、390 CSS px以上で300×533。表示幅の上限300pxで止まる。`alt`はMarkdownの代替文字がそのまま出る。

## Dockerイメージ

Podmanのrootlessで`Dockerfile.prod`を実際にビルドした。`--secret id=transit_config,src=transit-config.json`を渡した。

```
podman build -f Dockerfile.prod --secret id=transit_config,src=transit-config.json -t kazaguruma-prod-verify .
```

ビルドは成功し、137ページを静的生成した。`/usage`と`/beginners-guide`はどちらも`○`（静的）で524 B。イメージの中で次を確かめた。

| 確かめたこと | 結果 |
|---|---|
| `content/guides/*.md`がイメージに入る | 3ファイルとも`/app/content/guides/`にある |
| `.dockerignore`の`*.md`が直下だけを除外する | `README.md`等の直下のMarkdownは入らず、`content/guides/`は入る |
| 生成HTMLのアンカー | `基本的な使いかた`など日本語のアンカーが出る |
| `npm prune --production`の後も依存が残る | `node_modules/unified`と`node_modules/remark-parse`がある |
| イメージの起動と配信 | `next start`で`/usage`と`/beginners-guide`が200を返す |

`unified`と`remark-parse`は`dependencies`に入れたので、`npm prune --production`でも残る。`devDependencies`に入れていたら起動時に本文を読めずに落ちていた。

## 測らなかったもの

画面の見た目の良し悪しは、この記録の対象ではない。`compose.prod.yml`の`cloudflared`とCloudflareトンネルは動かしていない。イメージの配信は`--network=host`の直接接続で確かめた。
