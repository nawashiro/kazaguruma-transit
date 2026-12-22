# Design

## Context

- Next.js 15 の App Router では metadata が親から子へ浅くマージされる。root layout の `alternates` は、子が `alternates` を定義しない限り全ページに残る。
- `appUrl` は配布先が用意する Git 管理外の `app-config.json` にあり、ビルド時に `app-config.local.json` と選択される。現在の配布先の値は `http`。
- サイトは Cloudflare Tunnel の背後にあり、配信時の自動 HTTPS 書き換えで HTML の `link[href]` は `https` になる。`meta content` と XML は書き換わらない。このためソース上の `http` が見かけ上消える。
- `sitemap.ts` は動的 API を使わないためビルド時に静的生成される。場所データは `public/generated/location-data.json` にあり、`loadLocationPageData()` が同期で読む。
- 意見交換と認証まわりのページは `"use client"` を含むため、ページ自身は metadata を export できない。セグメントの layout で指定する必要がある。

## Goals / Non-Goals

**Goals:**

- インデックスさせるページが自分自身を canonical と `og:url` で指す。
- インデックスさせないページが `noindex` だけを出す。
- サイトマップが実際の公開ページ集合と一致し、すべて `https` の絶対 URL になる。
- `appUrl` の `http` 混入をビルド時に検出する。

**Non-Goals:**

- `og:image` の追加、hreflang、JSON-LD の変更。
- 場所詳細の description を場所ごとに書き分けること。title は既に固有。
- 意見交換のコンテンツを検索対象にすること。
- サイトマップの分割（URL は約 117 件で上限に遠い）。

## Decisions

### 1. root の canonical を廃止し、`metadataBase` とページ単位の相対 canonical にする

`createSiteMetadata(appUrl)` は `metadataBase` だけをサイト共通で設定し、`alternates.canonical` は各ページが自分のパス（`/usage` など）で指定する。Next.js が `metadataBase` と結合して絶対 URL を出す。

代替案として各ページで絶対 URL を組み立てる方法もあるが、`appUrl` の変更に全ページが追随する必要があり、末尾スラッシュの正規化も各所へ散る。`metadataBase` に一本化する。

リクエストの `Host` ヘッダーからオリジンを導出する方法は、ビルド時に生成するサイトマップと canonical が食い違い得るうえ、キャッシュも効かなくなるため採らない。

### 2. `og:url` もページ単位で指定する

子が `openGraph` を定義すると root の `openGraph` は丸ごと置き換わる。現在 `/beginners-guide`、`/usage`、`/locations` で `og:url`・`og:locale`・`og:type` が消えているのはこのため。各ページの `openGraph` に `url` を足し、サイト共通の `locale` と `type` は共通ヘルパーで補う。

### 3. `noindex` はセグメント layout に置く

- `/discussions` 配下は `discussions/layout.tsx` で一括指定する。配下に `"use client"` のページが複数あり、ページ単位では指定できない。
- `/settings` は `settings/layout.tsx`、`/login`、`/signup`、`/rate-limit`、`/routes` はページ自身で指定する。
- 全ページに `index, follow` を出している `CustomHead` の robots 指定は削除する。404 では Next.js が `noindex` を出すため、現状は矛盾する 2 つの meta が並ぶ。

`noindex` のページに canonical を付けない。canonical はインデックスさせるページのためのものとし、noindex と自己 canonical の併用は避ける。

### 4. サイトマップはビルド時に場所データから生成する

`sitemap.ts` で `loadLocationPageData()` を呼び、カテゴリと場所詳細の URL を組み立てる。`urn:uuid:` の ID は既存のリンクと同じ `encodeURIComponent` で URL に埋める。

- ハードコード案: データ更新で陳腐化するため却下。
- 動的サイトマップ案: `headers()` を使うとリクエストごとの生成になり、キャッシュと KISS に反するため却下。
- データ読み込みに失敗した場合は、静的ページだけのサイトマップを返す。ビルドは場所データの生成に失敗した時点で別途止まる。

`/locations` は `/locations/<先頭カテゴリ>` へ 307 で飛ぶため収録しない。`lastModified` は出さない。ビルド時刻は更新時刻ではなく、artifact の mtime も再生成のたびに新しくなるため、どちらも意味のある値にならない。

### 5. `appUrl` の https 検査は設定検証スクリプトに置く

`scripts/ensure-app-config.mjs` に、選択された設定の `appUrl` が絶対 URL で、localhost 系以外では `https` であることの検査を足す。このスクリプトは `predev`、`pretest`、`prebuild`、`prestart` と Dockerfile から呼ばれるため、ビルドと起動の両方で効く。`prebuild` は `next build` が `NODE_ENV=production` で走るのに対し、その時点では `NODE_ENV` が未設定なので、`APP_CONFIG_ENV` の既定を `production` にして同じ設定を選ばせる。

`parseAppConfig` に検査を足す案は採らない。テスト用の `http://production.example` のような値が弾かれ、配布済みの設定で実行時に落ちる危険がある。検証は「設定を作る・焼く」段階に寄せる。

### 6. 場所カテゴリの metadata は `generateMetadata` で作る

`/locations/[category-id]` に `generateMetadata` を追加し、カテゴリ名と件数を title と description に入れる。データは同期の JSON 読み込みなので、ページと metadata で 2 回読んでも実害はない。計測して重ければ React の `cache` で包む。

## Risks / Trade-offs

- [Cloudflare の書き換えでソースの `http` が見えない] → 設定検証で `https` を強制し、見かけに頼らない。
- [サイトマップが 117 件へ増える] → サイズは小さく、上限にも遠い。
- [カテゴリ metadata で artifact を 2 回読む] → 194KB の JSON 1 回追加。計測して問題があれば `cache` を入れる。
- [意見交換を noindex にすると将来インデックスしたくなったときに仕様変更が要る] → その時に layout から外し、canonical を足す。今回の意図は検索結果の質を保つこと。
- [配布先の `app-config.json` を直さないとビルドが失敗する] → 設定を直させるのがこの検査の目的である。失敗メッセージにファイルと期待値を出し、書き換え箇所を明示する。

## Migration Plan

1. 配布先の `app-config.json` の `appUrl` を `https://kazaguruma-transit.nawashiro.dev` へ書き換える。
2. `npm run build` で設定検証とサイトマップ生成を通す。
3. デプロイ後、`/sitemap.xml`、トップと `/usage` の canonical、`/login` の noindex を確認する。
4. ロールバックは metadata とサイトマップだけの変更なので、直前のイメージへ戻せばよい。
