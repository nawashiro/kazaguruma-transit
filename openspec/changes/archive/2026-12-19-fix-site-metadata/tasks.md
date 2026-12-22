# Tasks

## 1. 公開URLの検証

- [x] 1.1 `scripts/ensure-app-config.mjs` に、選択された設定を読み、`appUrl` が絶対 URL で、localhost 系以外では `https` であることを検証する処理を追加する。`scripts/__tests__/ensure-app-config.test.ts` の既存ケースを有効な設定へ直し、http の配布先・http の localhost・相対 URL の 3 ケースを追加して `npm run test:unit -- scripts/__tests__/ensure-app-config.test.ts` が通ることを確認する
- [x] 1.2 配布先の `app-config.json` の `appUrl` を `https://kazaguruma-transit.nawashiro.dev` へ書き換え、`node scripts/ensure-app-config.mjs` が成功することを確認する
- [x] 1.3 `docs/how-to/docker-setup.md` に、配布先の `appUrl` は `https` の絶対 URL でなければならず、`http` のままでは検証が失敗することを追記し、記載どおりの手順で検証コマンドが動くことを確認する

## 2. ページ単位の canonical と og:url

- [x] 2.1 `createSiteMetadata` を `metadataBase` とサイト共通項目だけを返す形に変え、`src/lib/site/__tests__/site-metadata.test.ts` を「canonical を返さない」「`metadataBase` が `appUrl` を指す」「空の `appUrl` では `metadataBase` を省く」へ更新して通す
- [x] 2.2 ページ用の metadata ヘルパーを `src/lib/site/site-metadata.ts` に追加し、パスから canonical と `og:url` を作り、`og:locale` と `og:type` を補うことを単体テストで確認する
- [x] 2.3 トップ、`/beginners-guide`、`/usage`、`/award`、`/license` をヘルパーへ移し、各ページの canonical が自分自身を指すことと、独自 `openGraph` を持つページでも `og:url`・`og:locale`・`og:type` が出ることをテストで確認する
- [x] 2.4 場所詳細の `generateMetadata` に canonical と `og:url` を追加し、詳細 URL 自身を指すことをテストで確認する

## 3. インデックス対象外ページのnoindex

- [x] 3.1 `discussions/layout.tsx` に `noindex` を追加し、`/discussions`、`/discussions/create`、`/discussions/manage`、`/discussions/[naddr]` の配下が noindex になることをテストで確認する
- [x] 3.2 `/login`、`/signup`、`/settings`、`/rate-limit`、`/routes` に `noindex` を追加し、各ページの metadata テストで確認する
- [x] 3.3 `CustomHead` から robots 指定を削除し、404 と noindex ページの HTML に `index` が現れず `noindex` だけが出ることをテストと実測で確認する

## 4. サイトマップ

- [x] 4.1 `src/app/__tests__/sitemap.test.ts` を新設し、公開ページ集合、`/locations` と noindex ページの除外、`https` の絶対 URL、末尾スラッシュの非重複、`lastModified` を出さないことをテストして失敗を確認する
- [x] 4.2 `sitemap.ts` を場所データからカテゴリと詳細を組み立てる実装へ変え、4.1 のテストを通す
- [x] 4.3 ビルド後の `/sitemap.xml` を取得し、収録 URL が公開ページと一致し、すべて `https` で始まることを確認する

## 5. 場所カテゴリの固有metadata

- [x] 5.1 `/locations/[category-id]` の `generateMetadata` について、カテゴリ名を含むこと、異なるカテゴリで title が異なること、canonical が自分自身を指すことをテストで確認する
- [x] 5.2 `generateMetadata` を実装し、5.1 のテストを通す

## 6. 統合確認

- [x] 6.1 `npm run typecheck`、`npm run lint`、関連するユニットテストを実行し、すべて通ることを確認する
- [x] 6.2 `npm run build` の後 `npm start` を起動し、トップ・`/usage`・場所カテゴリ・場所詳細の canonical と `og:url`、`/login` の noindex、`/sitemap.xml` の内容を HTTP 応答で確認する

## Workflow follow-up

- レビュー要件を満たした後、変更をアーカイブする。
- アーカイブ結果を検証する。
