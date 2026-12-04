# Proposal

## Why

実際にスケジュールどおり歩くと、表示される徒歩時間では間に合わない。現在の歩行速度は時速3キロメートルで、これは高齢者の平均的な歩行速度として置いた値だが、利用者本人の歩調には合っていない。2キロメートル毎時に下げれば、出発地の時刻が実際の歩調に合う。

同時に、カレンダーの通知は乗車の10分前で固定されているが、主要なカレンダーアプリはICSの通知指定を読まず自前の既定値で通知する。Googleカレンダーでは30分前になる。10分前という宣言は実態と一致していない。

## What Changes

- 歩行速度を時速2キロメートルにする。結果画面とPDFの出発地・目的地の時刻、経路探索の時刻補正、APIが返す徒歩時間が、すべて2キロメートル毎時で求まる。
- 徒歩距離の上限（750m）と警告線（500m）の根拠を、時刻計算の速度から切り離す。上限と警告線の値と判定は変えない。3キロメートル毎時は「距離の基準」として残し、時刻計算とは別の定数にする。
- カレンダーの通知を、乗車の10分前から30分前へ変える。主要なカレンダーアプリの既定値に宣言を合わせ、主要でないアプリでも同じ時刻に通知させる。
- カレンダーへ渡す入力のうち、route-calendar が読まない値を除去する。起点と到着点の緯度経度、停留所のID、直線距離、および stop_lat/stop_lon と重複する lat/lng。
- **BREAKING**（表示）: 出発地の表示時刻が、同じ徒歩距離でも速い時刻になる。距離の上限と警告の判定は変わらない。
- 結果画面の徒歩の案内文から、徒歩時間を取り除く。「バス停から徒歩15分（750m）以内」を「バス停から750m以内」にする。時間は推定値であり、歩く人によって変わるため、距離だけを示す。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `walk-network`: 徒歩時間の算出に使う歩行速度を2キロメートル毎時にする。750mと500mの距離の基準は時刻計算の速度と独立であることを、要求として明示する。
- `route-calendar`: 乗車イベントの通知時刻を、乗車の30分前で固定する要求を加える。
- `route-search-results`: 徒歩の案内文から時間を除き、距離だけを示す要求を加える。

## Impact

- `src/lib/transit/transit-params.ts`: 歩行速度を2へ変え、距離の基準の速度を別の定数として置く。値の消失を防ぐためコメントで役割を分ける。
- `src/lib/transit/transit-service.ts`: 徒歩時間の4か所が新しい速度を使う。式は変えない。
- `src/lib/calendar/route-calendar.ts`: 通知の定数を30分にする。
- `src/types/calendar.ts`、`src/lib/calendar/route-calendar.ts`、`src/components/features/RouteResultActions.tsx`の配線: 読まれない入力を落とす。`RouteResultActions`がPDF用の入力をそのまま流しているため、両者で使う値だけを選ぶ。
- `src/components/features/IntegratedRouteDisplay.tsx`: 遠すぎる地点の案内文から徒歩時間を除き、上限の距離を定数から取る。
- `src/lib/transit/__tests__/walking.test.ts`、`src/lib/transit/__tests__/transit-service-stops.test.ts`、`src/lib/calendar/__tests__/route-calendar.test.ts`、`src/components/features/__tests__/RouteCalendarExport.test.tsx`: 速度と通知の新しい値を固定する。分速の直書きを定数の参照へ変える。
- 影響を受けない: 停留所までの徒歩距離の算出、停留所候補の絞り込み、警告の判定と文言、経路の選択順位、地図、PDFの組版。
