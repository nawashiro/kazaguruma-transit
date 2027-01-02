# Proposal

## Why

営業時間の一覧は「今日から7日間」で、日ごとの曜日が今日の位置によってずれる。利用者が曜日の並びを覚えて比べられず、施設の定休日や週末の営業を暦週で把握しにくい。

## What Changes

- 場所詳細の営業時間の一覧を、日本時間の今日を含む暦週の日曜日から土曜日までの7日分にする。
- 「今日」の表示を一覧の先頭ではなく、今日の日付の行に付ける。今日以外の日は日付と曜日を表示する。
- 24時間営業の一覧も日曜日から土曜日までとする。
- 日曜日から土曜日の暦週を固定して表示し、土曜日は翌週の日曜日を一覧に含めない。翌日に開く時刻が必要な場合は、既存の営業状態の「次に開く時刻」で補う。
- 一覧の過去の日も日付と曜日と営業時間帯を表示する。過去の日を薄くするなどの特別な装飾はしない。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `opening-hours`: 一覧の範囲を今日から7日分から今日を含む日曜日始まりの暦週に変え、「今日」の表示を行の位置ではなく日付で決める。目的の文言も先一週間から今週に合わせる。

## Impact

- 計算と表示: `src/lib/location/opening-hours.ts`、`src/app/locations/location-detail/[id]/page.tsx`
- テスト: `src/lib/location/__tests__/opening-hours.test.ts`、`src/app/locations/location-detail/[id]/__tests__/page.test.tsx`、`src/app/locations/location-detail/[id]/__tests__/page.visual-contract.test.tsx`
- 仕様: `openspec/specs/opening-hours/spec.md`
- 変更しない: 現在の営業状態と次に変わる時刻、祝日の警告、解釈不能時の表示、MCPサーバーの出力、場所artifactの形式、外部取得。
