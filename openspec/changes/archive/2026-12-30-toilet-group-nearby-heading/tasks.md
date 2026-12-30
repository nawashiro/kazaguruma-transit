# Tasks

## 1. 場所の小見出し

- [x] 1.1 `src/lib/location/__tests__/route-toilet-groups.test.ts` に、名前または住所の小見出しが「〜の近く」になること、名前も住所も無い出発地と目的地が「出発地の近く」「目的地の近く」になることを確かめるテストを追加し、失敗を確認する
- [x] 1.2 `src/lib/location/route-toilet-groups.ts` に小見出しの文言を作る処理を追加し、`name`の値を変えずに1.1のテストを通す
- [x] 1.3 `src/components/features/__tests__/RouteSearchResults.nearby-toilets.test.tsx` に、`h3`の場所見出しが「〜の近く」になり、一覧の読み上げ名が「〜の近くのトイレ」になることを確かめるテストを追加し、`RouteNearbyToiletSection`を新しい文言に合わせて通す

## 2. 全体の確認

- [x] 2.1 `npm run typecheck`、`npm run lint`、`npm test`を通す
- [x] 2.2 `openspec validate toilet-group-nearby-heading --strict`を通し、仕様差分と実装にずれがないことを確認する
