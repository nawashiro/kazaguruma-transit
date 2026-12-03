# Proposal

## Why

千代田区には坂が多い。国交省「ほこナビ」は縦断勾配8.0%より大きい坂を「車いすに支障あり」としている。車いす利用者や歩行に制約のある利用者は、勾配8%超の坂を階段と同じ障害として事前に知る必要がある。結果ページは現在、階段だけを警告する。Issue #162。

## What Changes

- 徒歩ネットワークのartifactをv4にし、勾配8%超の坂を含むエッジの一覧`steep`を加える。**BREAKING** 既存のv3 artifactは読み込みに失敗し、`npm run prepare-data` での再生成が必要になる。
- 起動時の準備（`npm run prepare-data`）の生成で、国土地理院の標高タイル（5mメッシュ。値がない画素は10mメッシュで補う）を取得し、道に沿った20m区間の高低差から勾配を求める。取得物は`data/state/cache/dem/`へ置き、30日以内なら再利用する。置き場所と再利用は、`osm-artifact-lifecycle`に従う。
- 徒歩経路が坂を通るかを`containsSteepSlope`として返し、経路APIの応答と結果画面へ渡す。既存の項目は変えない。
- 結果ページの「徒歩で移動(Googleマップ)」の直下で、「階段あり」の次の行に、黄色いバッジ「勾配8%超の坂あり」を出す。
- 経路の選択は変えない。坂は連続量であり、階段のような同距離の比較に載せない。
- `highway=steps`、トンネル、橋、標高が取れないエッジは坂の判定に含めない。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `walk-network`: artifactの形式に坂のエッジを加え、標高から勾配を求める手順と、徒歩経路が坂を通るかの判定を定める。
- `route-search-results`: 結果ページで、坂を通る徒歩区間に距離と階段とは別の警告を示す。

## Impact

`src/lib/transit/walk-network.ts`、`scripts/lib/osm-walk-extract.ts`、`scripts/lib/dem-tile.ts`（新規）、`scripts/lib/slope-extract.ts`（新規）、`scripts/lib/walk-network-build.ts`、`scripts/lib/artifact-state.ts`、`scripts/update-walk-network.ts`、`src/lib/transit/transit-service.ts`、`src/lib/transit/route-result-model.ts`、`src/types/core.ts`、`src/components/features/IntegratedRouteDisplay.tsx`、`src/components/features/WalkDistance.tsx`、`src/lib/license/openDataLicenses.json`、`docs/how-to/update-walk-network.md`、`docs/how-to/prepare-data.md`。

依存パッケージの追加なし。`sharp`は既存の依存で、PNGの復号に使う。

外部への取得は`npm run prepare-data`と`npm run update-walk-network`だけで行う。実行時にOSMと標高タイルへ問い合わせない。`data/state/`はGit管理外であり、標高タイルもリポジトリへコミットしない。
