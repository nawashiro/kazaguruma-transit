# Proposal

## Why

トップページの説明は「千代田区地域福祉交通「風ぐるま」の自動案内サイト」であり、誰のためのアプリか、何を支援するかを伝えていない。メタデータの説明は「風ぐるま」の乗換案内サービスと、画面とも互いに違う文になっている。検索結果やSNSのカードから来た人と、画面を見た人が同じ説明を受け取れるようにする。

## What Changes

- トップページの見出し下の説明を`障害者・高齢者・支援者を対象に、地域福祉交通を利用した移動計画を支援するウェブアプリケーションです。`に変える。施設データの読み込みに失敗したときの見出しも同じ文にする。
- 説明文を1つの定数にまとめ、画面とメタデータが同じ文を参照する。
- Next.jsのmetadataの`description`、`openGraph.description`、`twitter.description`を同じ文にする。
- JSON-LDの`WebApplication.description`を同じ文にし、`audience.audienceType`を`障害者・高齢者と、その支援者`に変える。
- PWAの`public/manifest.json`の`description`を同じ文にする。
- **BREAKING** なし。画面の文字とメタデータの文だけを変え、経路検索、データ、APIの形を変えない。

## Capabilities

### New Capabilities

- `site-description`: サイトの説明文の正本と、トップページ、Next.jsのmetadata、JSON-LD、PWA manifestへ同じ文を出すことを定める。

### Modified Capabilities

なし。

## Impact

- `src/app/layout.tsx`、`src/components/layouts/StructuredData.tsx`、`src/app/page.tsx`、`src/components/features/HomeRouteForm.tsx`、`public/manifest.json`。
- `src/lib/site/`に説明文の定数を追加する。
- `src/app/__tests__/page.test.tsx`と、説明文の反映先を確かめる契約テストを追加する。
- `docs/how-to/seo-optimization.md`は確認先だけを書き、値を写していないため変えない。
