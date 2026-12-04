# Tasks

## 1. 注意書きのコンポーネントを作る

- [x] 1.1 `src/components/features/__tests__/SiteNotice.test.tsx`を追加し、`<p>`が4つこの順に並ぶこと、各行が空でないこと、`https://www.odpt.org/`への`target="_blank"`と`rel`に`noopener`を含むリンクが1つあること、`mailto:qmwrbiyfk@mozmail.com`へのリンクが1つあり新しいタブを開かないことを確かめ、`npx jest src/components/features/__tests__/SiteNotice.test.tsx`を実行して失敗する（RED）ことを確かめる。文言はテストに書かない。
- [x] 1.2 `src/components/features/SiteNotice.tsx`を追加し、4行をこの順に`<p>`で返し、3行目と4行目にリンクを置いて、同じコマンドでテストが成功する（GREEN）ことを確かめる。文言は公共交通オープンデータセンターの書式のまま置き、書式の2行目の末尾にある空白は残さない。
- [x] 1.3 `npm run typecheck`と`npx eslint src/components/features/SiteNotice.tsx src/components/features/__tests__/SiteNotice.test.tsx`を実行し、型とリントの指摘がないことを確かめる

## 2. 入力画面の注意書きを差し替える

- [x] 2.1 `src/components/features/__tests__/HomeRouteForm.test.tsx`に、入力画面の注意書きが検索フォームの直後にあり、その中に4つの`<p>`と2つのリンクが入り、「最新の運行情報はこちら【千代田区公式】」のリンクが注意書きの後にあることを確かめるテストを追加し、`npx jest src/components/features/__tests__/HomeRouteForm.test.tsx`を実行して失敗する（RED）ことを確かめる
- [x] 2.2 `src/components/features/HomeRouteForm.tsx`の2行の注意書きを`<SiteNotice />`に置き換え、運行情報のリンクをその下に残して、同じコマンドでテストが成功する（GREEN）ことを確かめる
- [x] 2.3 `grep -rn "千代田区とは関係ありません" src`が、`SiteNotice.tsx`以外に一致しないことを確かめる

## 3. 画面全体で確かめる

- [x] 3.1 `npx jest src/components/features src/app/__tests__/page.test.tsx`を実行し、入力画面とトップページの表示のテストが通ることを確かめる
- [x] 3.2 `npm run typecheck`と`npx eslint src/components/features src/app`を実行し、型とリントの指摘がないことを確かめる
- [x] 3.3 `npm run build`が通り、`/`のHTMLに4行の注意書きと2つのリンクが含まれることを確かめる

## Workflow follow-up

- 実装後、`openspec-sync-specs`で主仕様へ反映するか、`openspec archive`でアーカイブする。
- アーカイブ後、`openspec validate --specs --strict`で`route-search-form`の要件が主仕様に入ったことを確かめる。
