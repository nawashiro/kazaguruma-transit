# Proposal

## Why

サイト内の全ページが canonical でトップを指しており、検索エンジンは各ページをトップの重複とみなすため、サイトマップに URL を載せてもトップ以外がインデックスされない。あわせて配布先の `appUrl` が `http` のため、サイトマップの `loc` と `og:url` が `http` になり、301 を挟む。Issue #167 の「各ページでなくトップだけを指す」「http が混ざる」はどちらもこの状態を指している。

## What Changes

- root layout の共通 canonical を廃止し、各ページが自分のパスを canonical にする。`metadataBase` を `appUrl` から設定し、相対パスで解決する。
- `og:url` もページ自身を指すようにする。自前の `openGraph` を持つページで `og:url`・`og:locale`・`og:type` が消える問題を解消する。
- 検索結果に出さないページ（ログイン、アカウント作成、設定、レート制限、経路検索結果、意見交換の全階層）に `noindex` を付ける。
- 全ページに `index, follow` を出している `CustomHead` の robots 指定を削除し、404 の `noindex` と矛盾させない。
- サイトマップを、実際にインデックスさせる公開ページ（トップ、初心者ガイド、使いかた、受賞、ライセンス、場所カテゴリ、場所詳細）へ広げる。リダイレクトする `/locations` と noindex ページは収録しない。`loc` はすべて絶対 `https` URL とし、ビルド時刻の `lastModified` は出さない。
- 場所カテゴリページの title と description をカテゴリ名入りにして、20 ページの重複タイトルを解消する。
- ビルドと起動の設定検証で、localhost 以外の `appUrl` が `https` の絶対 URL であることを検査し、http の混入を再発させない。

Issue の直接原因である配布先の `app-config.json` は Git 管理外なので、追跡ファイルの差分には含まれない。適用の一部として配布先で `appUrl` を `https` へ書き換える。書き換えない限り、追加する検査でビルドが失敗する。

## Capabilities

### New Capabilities

- `site-metadata`: ページごとの canonical と Open Graph URL、インデックス対象外ページの noindex、サイトマップに収録する URL の集合、サイト内 URL の同一オリジン規則を定める。

### Modified Capabilities

- `app-config`: 設定検証に、`appUrl` が絶対 URL であり、localhost 以外では `https` であることの検査を加える。

## Impact

- `src/app/layout.tsx`、`src/lib/site/site-metadata.ts`、各 `layout.tsx` と `page.tsx` の metadata
- `src/app/sitemap.ts`
- `src/components/layouts/CustomHead.tsx`
- `scripts/ensure-app-config.mjs`、`package.json` の `prebuild`
- 配布先の `app-config.json`（Git 管理外、https への書き換えが必要）
- 既存テスト（`src/lib/site/__tests__/site-metadata.test.ts`、ルートページの metadata 契約テスト）の更新と、サイトマップ・設定検証の新規テスト
