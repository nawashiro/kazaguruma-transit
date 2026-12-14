# Tasks

## 1. 候補の名前のルビ

- [x] 1.1 `src/components/features/__tests__/LocationCandidates.test.tsx` のルビの契約を、地点索引の名前（`kind`が`station`や`public`）の候補は名前に`ruby-text`を持たず住所に持ち、住所候補（`kind`が`address`）は名前に持つ形へ書き換える。`DATA_STATE_DIR=.jest/state NODE_ENV=test npx jest --selectProjects unit --runTestsByPath src/components/features/__tests__/LocationCandidates.test.tsx` で RED を確かめる。
- [x] 1.2 `src/app/__tests__/page.test.tsx` に、トップページの住所検索で地点索引の名前が候補に出るとき、候補の名前の`span`が`ruby-text`を持たず住所の`span`が持つ契約と、住所候補の名前が`ruby-text`を持つ契約を足して失敗させる。`DATA_STATE_DIR=.jest/state NODE_ENV=test npx jest --selectProjects unit --runTestsByPath src/app/__tests__/page.test.tsx` で RED を確かめる。
- [x] 1.3 `src/components/features/LocationCandidates.tsx` で、名前の`span`に`ruby-text`を付けるのは`candidate.kind === "address"`のときだけにし、住所の`span`のルビは変えない。1.1 と 1.2 のテストが通ることを確かめる。

## 2. 統合確認

- [x] 2.1 `npm test` を実行し、単体・サーバーの全テストが通ることを確かめる。
- [x] 2.2 `npm run lint` と `npm run typecheck` を実行し、指摘がないことを確かめる。
- [x] 2.3 `openspec validate exclude-osm-names-from-geocode-candidates --strict` を実行し、仕様差分とタスクの形式に指摘がないことを確かめる。
- [x] 2.4 ローカルのNext.jsを起動し、ルビ表示を有効にしてトップページの住所検索で施設名を検索し、候補の名前にはルビが付かず住所には付くこと、住所（丁目・番）で検索した候補の名前にはルビが付くことを確認する。

## Workflow follow-up

- レビュー後に変更をアーカイブし、`route-search-form` と `ruby-readings` の差分が main spec へ反映されたことを確かめる。
