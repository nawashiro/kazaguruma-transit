# Proposal

## Why

車いす情報の「情報なし」バッジに使う`neutral`が緑を帯びた灰色（ライト`#41544C`、ダーク`#C7D4CE`）で、緑の成功色を使う「全面」バッジと並ぶと見分けにくい。仕様は「情報なし」を無彩色と定めているが、実際の色がその要件を満たしていない。

## What Changes

- ライトテーマの`neutral`を`#262626`、`neutral-content`を`#FFFFFF`にする。
- ダークテーマの`neutral`を`#D6D6D6`、`neutral-content`を`#121212`にする。
- テーマ契約のテストに、両テーマの`neutral`が無彩色（赤・緑・青が同値）であることと、文字とのコントラストが4.5:1以上であることを加える。

## Capabilities

なし。`location-ui`と`wheelchair-accessibility`はすでに「情報なしは無彩色」を要求しており、要件そのものは変えない。既存要件への実装を合わせるだけなので、`skip_specs: true`とする。

## Impact

`src/app/globals.css`のテーマ色と、`src/app/__tests__/public-shell-theme-contract.test.ts`の検査。`neutral`を使う車いす情報の「情報なし」、トイレの「情報なし」、「バス停から遠すぎ」、エリア外警告、場所一覧の不明バッジの見た目が変わる。
