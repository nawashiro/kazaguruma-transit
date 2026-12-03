# Design

## Context

説明文は現在、次の4系統に分かれて別々の文を持つ。

- 画面: `src/app/page.tsx`の`HomeDataError`と`src/components/features/HomeRouteForm.tsx`の`PageHeader`が`千代田区地域福祉交通「風ぐるま」の自動案内サイト`を持つ。
- Next.js metadata: `src/app/layout.tsx`の`description`、`openGraph.description`、`twitter.description`が、それぞれ少しずつ違う「乗換案内サービス」の文を持つ。
- JSON-LD: `src/components/layouts/StructuredData.tsx`の`WebApplication.description`が別の文を持つ。
- PWA manifest: `public/manifest.json`の`description`が別の文を持つ。

`src/app/layout.tsx`は`next/font/google`と`./globals.css`を読み込むため、単体テストからimportするとCSSとフォントの解決まで巻き込む。画面のテストは`src/app/__tests__/page.test.tsx`にあり、`getByRole("banner")`で説明文を確かめている。

## Goals / Non-Goals

**Goals:**

- 説明文の値と説明の対象を1か所に置き、画面とメタデータが同じ値を参照する。
- metadataとJSON-LDを、Next.jsの実行時依存を読み込まずに単体テストで確かめられる形にする。

**Non-Goals:**

- `title`、`keywords`、`canonical`、sitemap、robotsを変えない。
- メタデータの生成方法や、JSON-LDの種類を増やさない。
- 画面のレイアウト、文字サイズ、見出しの階層を変えない。

## Decisions

### 説明文は`src/lib/site/site-description.ts`の定数にする

`SITE_DESCRIPTION`（説明文）と`SITE_AUDIENCE_TYPE`（JSON-LDの対象）を定数として置く。画面、metadata、JSON-LDが同じ値を参照し、文の写し間違いをなくす。翻訳や言語切り替えは持たないため、関数やメッセージ辞書にしない。

### metadataの組み立てを`src/lib/site/site-metadata.ts`へ移す

`createSiteMetadata(appUrl)`を追加し、`src/app/layout.tsx`は`export const metadata = createSiteMetadata(appConfig.appUrl)`とする。`layout.tsx`がフォントとCSSを読み込むため単体テストからimportできず、metadataだけを純粋な関数として確かめられない。`Metadata`型のimportは型だけなので、テストの実行時依存は増えない。

代案として`layout.tsx`のソースを文字列で検査する契約テストも考えたが、値の一致を型と実行で確かめられず、書き換えに弱い。

### JSON-LDは`buildStructuredData()`として同じファイルから公開する

`src/components/layouts/StructuredData.tsx`が持つJSON-LDのオブジェクトを`buildStructuredData()`に切り出し、コンポーネントはその戻り値を`dangerouslySetInnerHTML`へ渡す。新しいファイルを作らずに、テストが同じ値の組み立てを読み出せる。`audience.audienceType`は`SITE_AUDIENCE_TYPE`を参照する。

### manifestは静的JSONのままにし、テストで一致を確かめる

`public/manifest.json`はビルド時に定数を差し込む仕組みを持たないため、`description`の値を書き換え、単体テストで`SITE_DESCRIPTION`と一致することを確かめる。manifest生成スクリプトを足すと、配信物がビルドに依存するようになり、今回の範囲を超える。

### 失敗画面も同じ文を出す

施設データの読み込みに失敗した画面は、現在`HomeDataError`が独自に説明文を持つ。正本の定数を参照し、エラーの案内は`role="alert"`のままで別に示す。

## Risks / Trade-offs

- [manifestの説明がコードの定数とずれる] → テストで`public/manifest.json`の`description`を`SITE_DESCRIPTION`と比較する。
- [metadataの組み立てを移すことでroot layoutの見通しが変わる] → `createSiteMetadata`は`src/lib/site/site-metadata.ts`に閉じ、breadcrumbなどほかのlayout設定は動かさない。
- [OGPとTwitterの文が長く、カードで省略される] → 指定どおり同一文を使う。省略は表示側の裁量であり、説明の内容を変えない。
