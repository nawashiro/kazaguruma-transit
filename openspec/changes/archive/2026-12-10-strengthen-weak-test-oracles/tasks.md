# Tasks

## 1. 距離計算のオラクル

- [x] 1.1 `src/lib/location/__tests__/location-list-state.test.ts` の `toBeGreaterThan(0)` を、同一地点で0、緯度差1度で `6371 * Math.PI / 180`（約111.195km、精度3桁）、対称性の検査へ置き換える。対象の戻り値を期待値の計算に使わない。`node node_modules/.bin/jest --selectProjects unit --runTestsByPath src/lib/location/__tests__/location-list-state.test.ts` が通ることを確認する
- [x] 1.2 `src/lib/location/location-list-state.ts` の13行目 `6371` を `6372` に一時変更し、1.1のテストが失敗することを確認する。`git checkout -- src/lib/location/location-list-state.ts` で戻し、再実行して成功することと `git status --short` が空であることを確認する

## 2. 合意分析のオラクル

- [x] 2.1 `src/lib/evaluation/__tests__/polis-consensus.test.ts` から `Math.random()` を除き、固定fixtureにする。賛成6人・反対6人が別クラスタになるfixtureを追加し、`groupAwareConsensus` のキーが入力の投稿IDと一致すること、全員一致のスコアが1人反対より高いこと、代表コメントが空でないこと、各代表の `tid` が入力に含まれ `agreeRatio`/`disagreeRatio` が入力どおりであること、`adjustedPValue >= pValue` であること、2回実行して合意スコアが一致し代表コメントがクラスタIDの入れ替えを除いて一致することを検査する。`node node_modules/.bin/jest --selectProjects unit --runTestsByPath src/lib/evaluation/__tests__/polis-consensus.test.ts` が通ることを確認する
- [x] 2.2 `src/lib/evaluation/polis-consensus.ts` の585行目 `clusterVotes.filter((v) => v === 1)` の `===` を `!==` に一時変更し、2.1のテストが失敗することを確認する。`git checkout -- src/lib/evaluation/polis-consensus.ts` で戻し、成功することと作業ツリーがクリーンであることを確認する

## 3. PDFの行送り

- [x] 3.1 `src/lib/pdf/__tests__/typography.test.ts` に、ルビのない平文2行を `paragraph` で組み、`extractText` の行ごとのベースライン差が本文サイズ × 1.7 であることを許容差付きで検査するテストを追加する。期待値を `paragraph` の戻り値から作らない。対象テストが通ることを確認する
- [x] 3.2 `src/lib/pdf/typography.ts` の189行目 `1.7` を `2.7` に一時変更し、3.1のテストが失敗することを確認する。`git checkout -- src/lib/pdf/typography.ts` で戻し、成功することと作業ツリーがクリーンであることを確認する

## 4. キャッシュの型検証

- [x] 4.1 `src/lib/discussion/__tests__/discussion-known-data-cache.test.ts` に、JSONとして妥当だが `kind` が文字列、`tags` に数値を含む、`id` が欠落したv2キャッシュを追加し、`loadKnownDiscussionData` が `null` を返すことを検査する。既存の「corrupt v2 JSON」が構文破壊だけを検査している状態を残さない。対象テストが通ることを確認する
- [x] 4.2 `src/lib/discussion/discussion-known-data-cache.ts` の73行目 `typeof event.kind === "number"` の `===` を `!==` に一時変更し、4.1のテストが失敗することを確認する。`git checkout -- src/lib/discussion/discussion-known-data-cache.ts` で戻し、成功することと作業ツリーがクリーンであることを確認する

## 5. 設定検証の独立性

- [x] 5.1 `src/lib/config/__tests__/app-config.test.ts` の不正fixtureを、1項目だけを壊した入力へ分割する。`discussion.enabled`、`support.enabled`、`nostrTimeoutMs`、`idleTimeoutMs`、`hardTimeoutMs`、`dedupWindowMs`、`announcement.information` の型不正を個別のケースとして追加し、それぞれが日本語の設定エラーで拒否されることを確認する
- [x] 5.2 `src/lib/config/app-config.ts` の96行目 `!isFiniteNumber(readStrategy.idleTimeoutMs)` の `||` を `&&` に一時変更し、5.1のテストが失敗することを確認する。`git checkout -- src/lib/config/app-config.ts` で戻し、成功することと作業ツリーがクリーンであることを確認する

## 6. 読み取り計画の全ターゲット

- [x] 6.1 `src/lib/discussion/__tests__/discussion-read-plan.test.ts` を、`discussion-references` だけでなく `discussion-meta`、`discussion-evaluations`、`discussion-list`、`discussion-edit`、`discussion-approvals` の各filter、limit、timeoutを検査する表形式へ拡張する。対象テストが通ることを確認する
- [x] 6.2 `src/lib/discussion/discussion-read-plan.ts` の48行目 `target === "discussion-meta"` の `===` を `!==` に一時変更し、6.1のテストが失敗することを確認する。`git checkout -- src/lib/discussion/discussion-read-plan.ts` で戻し、成功することと作業ツリーがクリーンであることを確認する

## 7. 到着時刻の境界

- [x] 7.1 `src/lib/transit/__tests__/route-display-model.test.ts` の表に、`24:00`、`23:60`、`12:60`、負の所要時間、秒付きの `09:30:00` を追加し、`UNKNOWN_TIME` と繰り上がりの期待値を検査する。対象テストが通ることを確認する
- [x] 7.2 `src/lib/transit/route-display-model.ts` の27行目 `hours > 23` の `23` を `24` に一時変更し、7.1のテストが失敗することを確認する。`git checkout -- src/lib/transit/route-display-model.ts` で戻し、成功することと作業ツリーがクリーンであることを確認する

## 8. 統合検証

- [x] 8.1 `npm test`、`npm run typecheck`、`npm run lint` が通ることを確認する
- [x] 8.2 `git status --short` に変異の残骸がなく、変更が強化した7つのテストとOpenSpecの変更だけであることを確認する。あわせて `openspec validate strengthen-weak-test-oracles --strict` が通ることを確認する

## Workflow follow-up

- レビュー後、この変更をアーカイブする。
- 変異テストの記録は `/tmp/mut/` にありリポジトリへ残さない。必要な知見だけをアーカイブ時の要約へ移す。
