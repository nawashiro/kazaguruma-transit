# Proposal

## Why

2026-12-10 に一度限りの変異テストを103モジュールへ実施し、1,859変異のうち712件が生存した。うち561件はテストが実際に実行した行での生存である。この中から、実装の破壊を検知できないことを再現確認した7件を対象にする。

`test-infrastructure` は「対象の分岐や状態更新を削ってもテストが成功し続ける状態を残してはならない（MUST NOT）」と定める。該当するテストは緑でありながらこの要件を満たしておらず、実装の退行を許す。緑のテストが誤った安心を与える状態を今のうちに閉じる。

## What Changes

確認済みの7ファイルを、記録した変異を殺せる検査へ強化する。実装コード、仕様、依存パッケージは変えない。

1. `src/lib/location/__tests__/location-list-state.test.ts`
   距離計算を `toBeGreaterThan(0)` だけで済ませるのをやめ、同一地点の0と、緯度1度あたりの既知の距離（約111.195km）で検査する。`6371→6372` や `π/180` の変異を殺す。
2. `src/lib/evaluation/__tests__/polis-consensus.test.ts`
   `Math.random()` のfixtureを固定し、`toHaveProperty` と範囲検査だけのオラクルをやめる。全員一致と1人反対のfixtureで合意スコアの関係を検査し、代表コメントが空のまま range 検査が素通りする状態を解消する。
3. `src/lib/pdf/__tests__/typography.test.ts`
   行送りの期待値を同じ `paragraph()` の戻り値から作る自己参照をやめ、生成したPDFの行間を仕様の1.7で検査する。`LINE_HEIGHT 1.7→2.7` を殺す。
4. `src/lib/discussion/__tests__/discussion-known-data-cache.test.ts`
   `{not-json` の構文破壊だけでなく、JSONとして妥当だが項目の型が不正なv2キャッシュを検査する。`typeof event.kind === "number"` などの変異を殺す。
5. `src/lib/config/__tests__/app-config.test.ts`
   不正fixtureが複数項目を同時に壊している状態をやめ、1項目だけを壊した入力で各検証を独立に検査する。`idleTimeoutMs` の `||→&&` などの変異を殺す。
6. `src/lib/discussion/__tests__/discussion-read-plan.test.ts`
   6ターゲットのうち `discussion-references` だけを検査する状態をやめ、各ターゲットのfilter、limit、timeoutを検査する。`target === "discussion-meta"` の変異を殺す。
7. `src/lib/transit/__tests__/route-display-model.test.ts`
   正常系と繰り上がりだけの表に、`24:00`、`23:60`、負の所要時間などの不正入力を加える。境界比較の変異を殺す。

あわせて、各タスクの完了条件に「記録した変異を当てるとテストが落ち、変異を戻すと通る」ことを含める。変異テストの常設化とCIへの追加は行わない。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

なし。`test-infrastructure` の既存要件をテスト側で満たす変更であり、要件レベルの振る舞いは変えない。仕様の差分を作らないため `.openspec.yaml` に `skip_specs: true` を設定する。

## Impact

- 変更: 上記7つのテストファイルのみ
- 変更しない: `src/lib` の実装、`openspec/specs`、依存パッケージ、CI設定
- 検証: 各テストが記録済みの変異で失敗し、変異なしで成功すること。全スイート、typecheck、lintが通ること
- リスク: 強化した検査が現在の実装の誤りを露呈する場合がある。その場合は振る舞いの変更になるため、この変更では実装を直さず、別の変更提案に分ける
