# Tasks

## 1. レート制限の保存値を不透明なキーへ改名する

- [x] 1.1 `scripts/__tests__/transit-cache-rebuild.test.ts` のレート制限レコードの作成・取得を `key` フィールドへ変え、現行スキーマでは失敗するREDを確認する。実行: `npm test -- --runInBand --runTestsByPath scripts/__tests__/transit-cache-rebuild.test.ts`。
- [x] 1.2 `prisma/schema.prisma` の `RateLimit.ip` を `RateLimit.key` へ改名し、`src/lib/db/data-manager.ts` の `RateLimitRecord`、`getRateLimitByIp` を `getRateLimitByKey` へ、`incrementRateLimit` と `resetRateLimit` の引数名を `key` へ揃える。`scripts/import-gtfs.ts` の検証用レコードも `key` にする。`npm run prisma:generate` の後に1.1と`npx tsc --noEmit --incremental false`が通ることを確認する。
- [x] 1.3 `dataManager.clearRateLimits()` を追加し、`src/lib/db/__tests__/data-manager.test.ts` で `prisma.rateLimit.deleteMany` を1回呼ぶことと、その失敗が例外として呼び出し元へ返ることを検証する。実行: `npm test -- --runInBand --runTestsByPath src/lib/db/__tests__/data-manager.test.ts`。

## 2. クライアントIPを日次鍵のHMACへ置き換える

- [x] 2.1 `src/lib/api/__tests__/rate-limit.test.ts` に、同じIPが同じ日は同じ64桁16進値で dataManager に渡ること、その値に生IPが含まれないこと、別IPでは別値になること、Asia/Tokyoの日付が変わると同じIPでも値が変わることを検証するREDテストを追加する。fake timersとモジュールの再読込で日跨ぎを再現し、dataManagerはモックする。実行: `npm test -- --runInBand --runTestsByPath src/lib/api/__tests__/rate-limit.test.ts` が失敗することを確認する。
- [x] 2.2 `src/lib/api/rate-limit.ts` に32バイトの日次鍵をメモリだけに保持する処理とHMAC-SHA256化を実装し、2.1をGREENにする。鍵は生成時のみ保持し、保存領域へ書き込まない。
- [x] 2.3 日付切替時に `dataManager.clearRateLimits()` が1回呼ばれ、削除が終わるまで後続の要求がカウンターを読み書きしないことを `src/lib/api/__tests__/rate-limit.test.ts` で検証する。切替直後の要求で `clearRateLimits` のPromiseを未解決のままにし、その間に到着した同日の2件目の要求では `getRateLimitByKey` と `incrementRateLimit` が呼ばれず、Promiseの解決後に新しい日のカウンターが残ることを確認する。
- [x] 2.4 `src/app/api/__tests__/transit-rate-limit.test.ts` の dataManager モックへ `clearRateLimits` を追加し、dataManager へ渡る引数の期待値を生IPから、同じIPでは同じHMAC値が渡るという検証へ更新する。上限と429応答、1時間窓、経路検索APIとページ検索の共有バケットの既存シナリオがGREENであることを確認する。実行: `npm test -- --runInBand --runTestsByPath src/app/api/__tests__/transit-rate-limit.test.ts`。

## 3. 統合確認

- [x] 3.1 レート制限とキャッシュ再生成の関連テストをまとめて実行し、すべてGREENであることを確認する。実行: `npm test -- --runInBand --runTestsByPath src/lib/api/__tests__/rate-limit.test.ts src/lib/db/__tests__/data-manager.test.ts src/app/api/__tests__/transit-rate-limit.test.ts src/app/mcp/__tests__/route.test.ts src/lib/transit/__tests__/search-routes.test.ts scripts/__tests__/transit-cache-rebuild.test.ts`。
- [x] 3.2 型検査、対象ファイルのESLint、差分の空白検査を通す。実行: `npx tsc --noEmit --incremental false`、変更した`src`・`scripts`・`prisma`関連ファイルへの`npx eslint`、`git diff --check`。
- [x] 3.3 レート制限のコードとスキーマから生IPを保存する経路が残っていないことを確認する。`getRateLimitByIp`、`RateLimit.ip`、`rateLimit` の `data: { ip` が `src` と `scripts` に0件であることを検索して確認する。

## Workflow follow-up

- レビュー要件を満たした後に変更をアーカイブし、`rate-limit-privacy`の仕様が反映されたことを確認する。
