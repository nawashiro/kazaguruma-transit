# Design

## Context

`isProductionBuildUsable` は `.next` の manifest を読み、揃っていれば再利用する。鮮度は見ていない。`global-setup.ts` はこの判定が偽のときだけ `npm run build` を実行する。

## Goals / Non-Goals

**Goals:**

- ソースがビルドより新しいときに、古いビルドを再利用しない。
- 既存の manifest 判定を弱めない。

**Non-Goals:**

- 常に再ビルドする運用。
- ビルド入力の完全な依存追跡（webpack の入力解決を再現しない）。

## Decisions

`.next/BUILD_ID` の mtime をビルド完了時刻とみなし、ビルド入力のうち最も新しい mtime と比べる。入力が1つでも新しければ再利用しない。

入力は、ビルド結果に影響する tracked なファイルに限る。`src`、`content`、`next.config.ts`、`tsconfig.json`、`package.json`、`prisma/schema.prisma`、`app-config.json`、`app-config.local.json`。`public` は `next start` が実行時に読むため含めない。存在しない入力は無視する。

代替案は git の HEAD 時刻との比較。未コミットの変更を見落とすため採らない。常時再ビルドは、テスト1回あたり数分を払うことになり採らない。

mtime の比較はファイルシステムの粒度に依存する。ビルド直後に触った程度では誤差が出るが、再ビルドする側に倒れるだけなので許容する。

## Risks / Trade-offs

- 触っただけで再ビルドが走り、テスト開始が遅くなる。正しさを遅さより優先する。
- `public` や環境変数の変更は検出しない。ビルド結果に影響する変更は入力一覧へ足す。
