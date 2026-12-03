# Tasks

## 1. 説明文の正本を置く

- [x] 1.1 `src/lib/site/__tests__/site-description.test.ts`を追加し、`SITE_DESCRIPTION`が`障害者・高齢者・支援者を対象に、地域福祉交通を利用した移動計画を支援するウェブアプリケーションです。`で、`SITE_AUDIENCE_TYPE`が`障害者・高齢者と、その支援者`であることを確かめ、`npx jest src/lib/site`を実行して失敗する（RED）ことを確かめる
- [x] 1.2 `src/lib/site/site-description.ts`に`SITE_DESCRIPTION`と`SITE_AUDIENCE_TYPE`を追加し、`npx jest src/lib/site`が通る（GREEN）ことを確かめる

## 2. トップページの説明を差し替える

- [x] 2.1 `src/app/__tests__/page.test.tsx`の説明文の期待値とテスト名を新しい文に変え、失敗画面にも同じ文が出ることを確かめるテストを追加して、`npx jest src/app/__tests__/page.test.tsx`を実行し、失敗する（RED）ことを確かめる
- [x] 2.2 `src/components/features/HomeRouteForm.tsx`と`src/app/page.tsx`の`PageHeader`の`description`を`SITE_DESCRIPTION`の参照に変え、`npx jest src/app/__tests__/page.test.tsx`が通る（GREEN）ことを確かめる

## 3. Next.jsのmetadataを正本へそろえる

- [x] 3.1 `src/lib/site/__tests__/site-metadata.test.ts`を追加し、`createSiteMetadata("https://example.test")`の`description`、`openGraph.description`、`twitter.description`が`SITE_DESCRIPTION`と一致し、`title`、`keywords`、`canonical`が現在の値のままであることを確かめ、`npx jest src/lib/site`を実行して失敗する（RED）ことを確かめる
- [x] 3.2 `src/lib/site/site-metadata.ts`に`createSiteMetadata`を追加し、`npx jest src/lib/site`が通る（GREEN）ことを確かめる
- [x] 3.3 `src/app/layout.tsx`の`metadata`を`createSiteMetadata(appConfig.appUrl)`の結果に置き換え、`npx tsc --noEmit`と`npx jest src/lib/site src/app/__tests__/page.test.tsx`が通ることを確かめる

## 4. JSON-LDの説明と対象をそろえる

- [x] 4.1 `src/components/layouts/__tests__/StructuredData.test.tsx`を追加し、`buildStructuredData()`の`description`が`SITE_DESCRIPTION`、`audience.audienceType`が`SITE_AUDIENCE_TYPE`、`name`と`about`が現在の値のままであることを確かめ、`npx jest src/components/layouts/__tests__/StructuredData.test.tsx`を実行して失敗する（RED）ことを確かめる
- [x] 4.2 `src/components/layouts/StructuredData.tsx`のJSON-LDの組み立てを`buildStructuredData()`として公開し、`description`と`audience.audienceType`を参照に変え、同じコマンドが通る（GREEN）ことを確かめる

## 5. PWA manifestの説明をそろえる

- [x] 5.1 `public/manifest.json`の`description`を新しい文に変え、`npx jest src/lib/site`に`public/manifest.json`を読んで`SITE_DESCRIPTION`と一致し、`name`と`short_name`が変わっていないことを確かめるテストを追加して通ることを確かめる

## 6. 全体を確かめる

- [x] 6.1 `npx tsc --noEmit`と`npx eslint src/lib/site src/app src/components/layouts src/components/features`を実行し、型とリントの指摘がないことを確かめる
- [x] 6.2 `grep -rn "自動案内サイト\|千代田区の地域福祉交通「風ぐるま」の乗換案内サービス" src public`が空になり、`npm run build`が通り、`/`のHTMLの`<meta name="description">`、OGP、Twitterの説明、JSON-LD、manifestが同じ文になることを確かめる

## Workflow follow-up

- 実装後、`openspec-sync-specs`で主仕様へ反映するか、`openspec archive`でアーカイブする。
- アーカイブ後、`openspec validate --specs --strict`で`site-description`が主仕様に入ったことを確かめる。
