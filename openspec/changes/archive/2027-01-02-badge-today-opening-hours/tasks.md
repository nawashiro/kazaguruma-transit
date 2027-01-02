# Tasks

## 1. 今日バッジの表示

- [x] 1.1 `page.test.tsx`と`page.visual-contract.test.tsx`に、今日の行の`time`が`badge`・`badge-primary`・`badge-lg`・`whitespace-nowrap`を持ち、`badge-outline`と状態バッジの意味色（`badge-success`・`badge-warning`・`badge-error`・`badge-neutral`）を持たず、`ruby`の内側にないこと、今日以外の行のラベルはバッジではないこと、`dateTime`がその日の日付のままであることを検証する失敗テストを追加し、`npm run test:unit -- "src/app/locations/location-detail/[id]/__tests__/page.test.tsx" "src/app/locations/location-detail/[id]/__tests__/page.visual-contract.test.tsx"`が失敗することを確認する
- [x] 1.2 `WeekSchedule`の今日の分岐で`time`要素に`badge badge-primary badge-lg whitespace-nowrap text-base font-bold`を付け、今日以外の行にはバッジを付けず、1.1のテストが通ることを確認する
- [x] 1.3 `npm run lint`と`npm run typecheck`が通ることを確認する

## 2. ルビと目視の確認

- [x] 2.1 開発サーバーを起動し、営業時間のある場所詳細を、プロジェクトの目視確認の手順で`podman`の`localhost/a11y-chrome:latest`を`--entrypoint /usr/bin/chromium`・`--network=host`・`--headless=new`・`--no-sandbox`で起動して撮影する。ライトとダーク、狭い画面幅、ルビ表示ONとOFFのそれぞれで、今日の行にだけ主色のバッジが付き、「今日」がルビの付かない1行のまま16px以上で表示され、時間帯と重ならないことを確認する

## Workflow follow-up

- 目視とレビューが済んだら、`openspec-archive-change`でこの変更をアーカイブし、`openspec/specs/location-ui/spec.md`へ反映する。
