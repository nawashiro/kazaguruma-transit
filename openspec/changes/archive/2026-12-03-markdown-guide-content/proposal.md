# Proposal

## Why

`/usage` と `/beginners-guide` の本文は `page.tsx` にTSXとして直書きされている。文章を一行直すたびに、カード、目次、見出しの`id`、画像の寸法という4つの部品を同時に手で合わせる必要がある。目次は見出しへ手で対応させた`<a href="#basic-usage">`の並びで、見出しを足すと目次と`id`の両方を直すことになる。文章の管理だけをしたい人にとって、この結び付きは目的に対して過剰である。

## What Changes

- 2ページの本文を`content/guides/`配下のMarkdownへ移す。画面側は本文を持たず、Markdownを読んで描画する。
- h1の見出しと説明も各ファイルのfrontmatterへ移す。文章を直す人が開くファイルを1つにする。
- レベル2見出しから目次を生成する。目次と見出しのアンカーは同じ解決から作るので、見出しを足しても目次を書き換えない。
- レベル2見出しの節をカードとして組む。Markdownの見出しがカードのタイトルになる。
- 画像は実ファイルの寸法を測り、本文の列に収まる上限で表示する。Markdownに幅と高さを書かせない。
- ルビは`{風|かざ}`と書く。Markdown中の生のHTMLは解釈しない。ルビを振る手段だけを残し、TSX直書きが裏口から戻るのを防ぐ。
- **BREAKING**: 見出しの`id`は見出しの文字から作る。旧来の`#basic-usage`、`#what-is`などのASCIIのアンカーは消える。サイト内リンクは目次だけが参照しており、目次も同時に生成するため、サイト内で切れるリンクは出ない。サイト外からの`#basic-usage`形式の直リンクは移動先を失う。
- 画像の寸法を`src/app/usage/page.tsx`のソース文字列で検査する既存の検査を、描画結果を見る検査へ移す。ソース文字列の検査は本文をMarkdownへ移した時点で空振りする。

## Capabilities

### New Capabilities

- `guide-content`: 案内ページの本文をMarkdownで管理し、見出し、目次、カード、画像、ルビをMarkdownの構造から組み立てる能力。

### Modified Capabilities

なし。既存の`breadcrumb-navigation`と`location-ui`は案内ページの本文構造を定めていない。`site-description`が定める説明文の正本は変わらない。

## Impact

- 新規: `content/guides/usage.md`、`content/guides/beginners-guide.md`、`src/lib/guide/`（Markdownの解析とルビの展開）、`src/components/guide/`（描画、目次、画像）。
- 変更: `src/app/usage/page.tsx`、`src/app/beginners-guide/page.tsx`をサーバーコンポーネントにし、Markdownを読む。`package.json`に`unified`と`remark-parse`を追加する。
- 検査: `src/app/__tests__/requested-kiss-layout-contract.test.ts`の画像寸法の検査を描画結果の検査へ移す。
- 変えない: 画面に出る文章、`layout.tsx`のmetadata、カードの外観、ルビフルの初期化、サイトマップ。`PageHeader`の見出しと説明は、値をMarkdownのfrontmatterから渡す形に変える。
- 運用: `content/guides/*.md`はビルド時に読む。`Dockerfile.prod`は`COPY . .`の後に`npm run build`を実行する。`.dockerignore`の`*.md`は文脈の直下だけを除外し、`content/guides/`のMarkdownはイメージへ入る（[Build context](https://docs.docker.com/build/concepts/context/)の`.dockerignore`節）。ファイルを欠くとビルドが失敗するので、除外が変われば黙って空の画面にはならない。
