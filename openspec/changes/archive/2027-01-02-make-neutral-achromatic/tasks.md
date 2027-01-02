# Tasks

## 1. テーマ色の無彩色化

- [x] 1.1 `src/app/__tests__/public-shell-theme-contract.test.ts`に、ライト／ダーク両テーマの`neutral`が赤・緑・青同値の無彩色であることを検査するテストを追加し、`npm run test:unit -- src/app/__tests__/public-shell-theme-contract.test.ts`が失敗することを確認する
- [x] 1.2 `src/app/globals.css`のライトの`neutral`を`#262626`、`neutral-content`を`#FFFFFF`に、ダークの`neutral`を`#D6D6D6`、`neutral-content`を`#121212`に変更し、同じテストが通ることを確認する
- [x] 1.3 バッジを使う画面の単体テスト（`BarrierAccessibility.test.tsx`、`NearbyToiletList.test.tsx`、`WalkDistance.test.tsx`）と`npm run typecheck`が通ることを確認する
- [x] 1.4 起動中のアプリで場所詳細の車いす情報「情報なし」をライト／ダーク両テーマで撮影し、バッジが無彩色で「全面」の緑と見分けられること、文字が読めることを目視で確認する
