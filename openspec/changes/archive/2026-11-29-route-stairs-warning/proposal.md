# Proposal

## Why

徒歩経路は階段を含むことがあり、実測では最寄り停留所までの徒歩区間の12.8%が階段を通る。車いす利用者や歩行に制約のある利用者は、乗るバスを決めた後で初めて階段に気づく。階段の有無は、乗降停留所を選ぶ前に知る必要がある。

## What Changes

- 徒歩ネットワークのartifactへ階段のエッジを持たせ、`WALK_NETWORK_VERSION`を2にする。**BREAKING** 既存のartifactは読み込みに失敗し、`npm run update-walk-network`での再生成が必要になる。
- 徒歩経路を求めたとき、その経路が階段を通るかを返す。
- 同じ長さの経路に階段を通らないものがあるときは、階段を通らない経路を選ぶ。距離は変えない。
- 結果ページの「徒歩で移動(Googleマップ)」の直下に、階段を通る徒歩区間だけ「階段あり」の警告を文字付きで示す。徒歩距離と「バス停から遠い」の警告はそのまま保つ。
- 経路APIの応答に、徒歩区間ごとの階段の有無を加える。既存の項目は変えない。
- PDFの経路票には階段の警告を出さない。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `walk-network`: artifactの形式に階段のエッジを加え、徒歩経路が階段を通るかを返す。
- `route-search-results`: 結果ページで、階段を通る徒歩区間に警告を示す。

## Impact

`src/lib/transit/walk-network.ts`、`scripts/lib/osm-walk-extract.ts`、`scripts/lib/walk-network-build.ts`、`src/lib/transit/transit-service.ts`、`src/lib/transit/route-result-model.ts`、`src/types/core.ts`、`src/components/features/IntegratedRouteDisplay.tsx`、`src/components/features/WalkDistance.tsx`、`src/components/features/RouteSearchResults.tsx`、`data/walk-network.json`、`docs/how-to/update-walk-network.md`。

依存パッケージの追加なし。外部サービスへの問い合わせの追加なし。階段の有無はビルド時のartifactから読み、実行時にOSMを取得しない。
