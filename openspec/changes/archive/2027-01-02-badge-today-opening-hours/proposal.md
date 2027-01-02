# Proposal

## Why

営業時間の一覧では「今日」が日付や曜日と同じ素のテキストで並んでおり、7日の中で今日の行をすぐに見分けられない。来訪前に今日の営業時間を探すとき、視線が一覧を往復してしまう。

## What Changes

- 営業時間の一覧で、今日の行のラベルを日付・曜日の代わりに「今日」と書いた主色の塗りバッジで表示する。
- バッジは標準のバッジを使い、アウトラインにしない。文言は折り返さず、文字は16px以上にする。
- 今日のラベルはその日の日付を持つ`time`要素のままにする。日付・曜日・時間帯のルビ除外を維持し、今日のバッジにもルビを付けない。
- バッジは状態ではないため、営業中・営業時間外の状態バッジの意味色は使わない。
- 今日以外の日の表示、一覧の日曜日から土曜日の範囲、営業時間の評価、状態バッジ、MCPサーバーの出力は変えない。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `location-ui`: 営業時間一覧の今日のラベルを主色の標準バッジで示す要件を追加し、ルビ表示を有効にしてもルビを付けず、文言を折り返さないことを固定する。

## Impact

- 表示: `src/app/locations/location-detail/[id]/page.tsx`の`WeekSchedule`
- テスト: `src/app/locations/location-detail/[id]/__tests__/page.test.tsx`、`src/app/locations/location-detail/[id]/__tests__/page.visual-contract.test.tsx`
- 仕様: `openspec/specs/location-ui/spec.md`
- 変更しない: 営業時間の評価結果とその週の範囲、`time`要素の`dateTime`の値、状態バッジ、ルビ辞書、MCPサーバーの出力、場所artifactの形式、外部取得
