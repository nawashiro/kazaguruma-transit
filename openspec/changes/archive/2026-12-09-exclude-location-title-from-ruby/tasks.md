# Tasks

## 1. 失敗するテストを先に書く

- [x] 1.1 `src/components/layouts/__tests__/PageHeader.test.tsx` に、`titleRuby={false}` のとき h1 が `ruby-text` を持たず、見出し・説明・補足の文字が変わらないテストを加える。`DATA_STATE_DIR=.jest/state NODE_ENV=test npx jest --selectProjects unit src/components/layouts/__tests__/PageHeader.test.tsx` を実行し、新しいテストが失敗することを確かめる。
- [x] 1.2 `src/app/locations/location-detail/[id]/__tests__/page.test.tsx` に、成功表示の h1 がルビ付与の対象外で、施設名をそのまま見出しに持つテストを加える。`DATA_STATE_DIR=.jest/state NODE_ENV=test npx jest --selectProjects unit "src/app/locations/location-detail/[id]/__tests__/page.test.tsx"` を実行し、新しいテストが失敗することを確かめる。

## 2. 実装

- [x] 2.1 `src/components/layouts/PageHeader.tsx` に `titleRuby` を加え、既定を `true` にして h1 の `ruby-text` を指定に応じて付け外しする。1.1 のテストが通ることを確かめる。
- [x] 2.2 `src/app/locations/location-detail/[id]/page.tsx` の成功表示で `titleRuby={false}` を渡す。1.2 と既存の場所詳細ページのテストが通ることを確かめる。

## 3. 回帰確認

- [x] 3.1 `DATA_STATE_DIR=.jest/state NODE_ENV=test npx jest --selectProjects unit src/components/layouts/__tests__/PageHeader.test.tsx "src/app/locations/location-detail/[id]/__tests__"` を実行し、見出しの既定ルビと場所詳細の例外の両方が通ることを確かめる。
- [x] 3.2 `npx eslint src/components/layouts/PageHeader.tsx "src/app/locations/location-detail/[id]/page.tsx" src/components/layouts/__tests__/PageHeader.test.tsx "src/app/locations/location-detail/[id]/__tests__"` と `npm run typecheck` を実行し、警告と型エラーがないことを確かめる。

## Workflow follow-up

- レビュー後に変更をアーカイブし、`location-ui` と `breadcrumb-navigation` の差分が main spec へ反映されたことを確かめる。
