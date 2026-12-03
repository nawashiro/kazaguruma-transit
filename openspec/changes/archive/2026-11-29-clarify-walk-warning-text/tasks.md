# Tasks

## 1. 警告の文言と構造

- [x] 1.1 `src/components/features/__tests__/IntegratedRouteDisplay.test.tsx`へ、階段を通る区間で「階段」のバッジと「この道には1つ以上の階段があります。」の文が同じ`p`にあることを確かめるテスト、坂を通る区間で「坂道」のバッジと「この道には勾配8%を超える坂があります。」の文が同じ`p`にあることを確かめるテスト、バッジが`shrink-0`と`whitespace-nowrap`を持ち、折り返さない行に説明文と同じ行で並ぶことを確かめるテストを先に書き、`npm run test:unit -- IntegratedRouteDisplay`が新しい期待で失敗することを確認する。
- [x] 1.2 `src/components/features/WalkDistance.tsx`の`StepsWarning`と`SlopeWarning`がバッジの`span`と説明文の`span`を返すように実装する。行の`flex items-center gap-2`への変更は`IntegratedRouteDisplay.tsx`の`WalkLink`で行う。`npm run test:unit -- IntegratedRouteDisplay`を通す。
- [x] 1.3 `src/components/features/__tests__/RouteSearchResults.test.tsx`の「階段あり」を探す期待値を新しい文言へそろえ、`npm run test:unit -- RouteSearchResults`を通す。

## 2. 統合確認

- [x] 2.1 `npm run test`、`npx tsc --noEmit --incremental false`、`npm run lint`を通す。
- [x] 2.2 開発サーバーで階段と坂を含む徒歩区間の経路を検索し、結果ページの「徒歩で移動(Googleマップ)」の直下で、階段の行に「階段」のバッジと説明文、その次の行に「坂道」のバッジと説明文が出ることを確認する。画面幅と文字拡大の状態でもバッジが折り返さないことを同じ操作で確認する。
