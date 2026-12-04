# Tasks

## 1. 速度の定数を分ける

- [x] 1.1 `src/lib/transit/transit-params.ts`の`WALKING_SPEED_KM_H`を2にし、距離の基準として`WALK_DISTANCE_BASIS_KM_H: 3`を加える。両者の役割をコメントに書く。`npm run typecheck`が通ることを確認する。
- [x] 1.2 `WALKING_SPEED_KM_MIN`が2キロメートル毎時から導かれること（1/30キロメートル毎分）を、値の検査で確認する。

## 2. 徒歩時間の算出を新しい速度へ付け替える

- [x] 2.1 `src/lib/transit/__tests__/walking.test.ts`を新しい値へ書き換える。600メートルが18分、1キロメートルが30分になることを先に書いて失敗させる。
- [x] 2.2 `src/lib/transit/__tests__/transit-service-stops.test.ts`の分速`0.05`の直書きを`TRANSIT_PARAMS.WALKING_SPEED_KM_MIN`の参照へ変える。`npx jest src/lib/transit/__tests__/transit-service-stops.test.ts`が通ることを確認する。
- [x] 2.3 経路検索の徒歩時間が新しい速度で求まることを、`npx jest src/lib/transit`が通ることで確認する。

## 3. カレンダーの通知を30分前にする

- [x] 3.1 `src/lib/calendar/__tests__/route-calendar.test.ts`の通知の検査を`TRIGGER:-PT30M`へ先に書き換えて失敗させる。乗車30分前の時刻になること、乗換のある経路で各区間に付くこと、徒歩時間で変わらないことを含める。
- [x] 3.2 `src/lib/calendar/route-calendar.ts`の`BOARDING_ALARM_MINUTES`を30にする。`npx jest src/lib/calendar`が通ることを確認する。

## 4. 読まれない入力の除去

- [x] 4.1 `src/types/calendar.ts`の`RouteCalendarInput`から`originLat`、`originLng`、`destLat`、`destLng`を、`CalendarStop`から`stopId`、`distance`、`lat`、`lng`を落とす。`npm run typecheck`で、読まれない値の配線が型エラーとして現れることを確認する。
- [x] 4.2 `src/components/features/RouteResultActions.tsx`で、カレンダーへ渡す値をPDFと分ける。カレンダーが読む停留所名と座標だけを渡す。`npx jest src/components/features/__tests__/RouteCalendarExport.test.tsx src/lib/calendar`が通ることを確認する。
- [x] 4.3 `src/lib/calendar/__tests__/route-calendar.test.ts`と`src/components/features/__tests__/RouteCalendarExport.test.tsx`の停留所の作り物から、落とした値を消す。不要になった値の代入が残っていないことを`npm run lint`で確認する。

## 5. 案内文から徒歩時間を消す

- [x] 5.1 `src/components/features/__tests__/IntegratedRouteDisplay.test.tsx`に、遠すぎる地点の案内文が「バス停から750m以内の地点を選んでください」になり、徒歩時間を含まないことを先に書いて失敗させる。
- [x] 5.2 `src/components/features/IntegratedRouteDisplay.tsx`の案内文を「バス停から750m以内の地点を選んでください」にする。750mは`TRANSIT_PARAMS.MAX_WALK_TO_STOP_METERS`から取る。`npx jest src/components/features/__tests__/IntegratedRouteDisplay.test.tsx`が通ることを確認する。

## 6. 全体の検証

- [x] 6.1 `npm test`が通ることを確認する。
- [x] 6.2 `npm run lint`と`npm run typecheck`が通ることを確認する。
- [x] 6.3 実際の経路で結果画面とPDFを開き、出発地の時刻が同じ徒歩距離で速くなり、距離の警告の判定と文言が変わっていないことを目視で確認する。750mを超える目的地を指定し、案内文が「バス停から750m以内の地点を選んでください」と出ることも確かめる。
- [x] 6.4 実際の経路でカレンダーを出力し、通知が`TRIGGER:-PT30M`であることをファイルの内容で確認する。
