# Tasks

## 1. 営業時間の週計算

- [x] 1.1 `src/lib/location/__tests__/opening-hours.test.ts`に、水曜日では今日を含む日曜日から土曜日までの7日分になること、今日の行にだけ`isToday`が付くこと、日曜日は先頭、土曜日は末尾が今日になり翌週の日曜日を含まないこと、24時間営業の一覧も同じ週になることを検証する失敗テストを追加し、`npm run test:unit -- "src/lib/location/__tests__/opening-hours.test.ts"`が失敗することを確認する。
- [x] 1.2 `src/lib/location/opening-hours.ts`に日本時間の日曜日00:00を求める週開始の関数を追加し、`buildWeek`と`buildAllDayWeek`の範囲と`isToday`をその週開始から計算する。1.1と既存のテストが通り、プロセスのTZがUTCでもAsia/Tokyoでも同じ週になることを`npm run test:unit -- "src/lib/location/__tests__/opening-hours.test.ts"`で確認する。

## 2. 表示の今日の位置

- [x] 2.1 `src/app/locations/location-detail/[id]/__tests__/page.test.tsx`と`page.visual-contract.test.tsx`に、水曜日に表示したとき先頭が日曜日、水曜日の行だけが「今日」、今日以外は日付と曜日、土曜日までで翌週の日曜日がないこと、過去の日も日付と曜日と営業時間帯を持つことを検証する失敗テストを追加し、`npm run test:unit -- "src/app/locations/location-detail/[id]/__tests__/page.test.tsx"`が失敗することを確認する。
- [x] 2.2 `src/app/locations/location-detail/[id]/page.tsx`の`WeekSchedule`を、先頭の行ではなく`day.isToday`で「今日」と表示するように変更し、2.1と既存の表示テストが通ることを`npm run test:unit -- "src/app/locations/location-detail/[id]/__tests__/page.test.tsx" "src/app/locations/location-detail/[id]/__tests__/page.visual-contract.test.tsx"`で確認する。

## 3. 全体確認

- [x] 3.1 `npm run test:unit -- "src/lib/location/__tests__/opening-hours.test.ts" "src/app/locations/location-detail/[id]/__tests__/page.test.tsx" "src/app/locations/location-detail/[id]/__tests__/page.visual-contract.test.tsx"`と`npm run typecheck`が通ることを確認する。
- [x] 3.2 開発サーバーを起動し、営業時間のある場所詳細を水曜日と土曜日の日付で確認する。一覧が日曜日から土曜日で、今日の行にだけ「今日」が付き、休みの日と複数の時間帯が従来どおり表示されることを、プロジェクトの目視確認の手順で確認する。
- [x] 3.3 `openspec validate "show-opening-hours-sunday-to-saturday"`が通ることを確認する。

## Workflow follow-up

- 実装と確認が終わったら、レビューを経てこの変更をアーカイブする。
