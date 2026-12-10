# Proposal

## Why

プロトタイプ期に書かれたコードの多くが現役のまま残っている。2025年5月時点のソース64本のうち29本が現存し、`route-algorithm.ts`、`transit-service.ts`、`api/transit/route.ts` という経路探索の中核を含む。一方、テストは大半が2026年に書かれている。テストが実装より後に書かれると、オラクルが実装そのものになり、実装の誤りを固定してしまう。

実測では、245ファイル・2,487テストが約58秒で全て通る。しかし `src/lib/db/__tests__/database.test.ts` は対象のメソッドをモックに差し替え、自分が呼んだ回数を確認しているだけであり、実装を消しても通る。`database.ts` と `transit-manager.ts` はテスト以外から参照されておらず、`route-search-state.ts` はサーバー描画を定める `route-search-results` と逆行するクライアント用の reducer である。緑のテストが、死んだコードの削除を妨げている。

憲章はTDDを動作変更の前提に置く。テストが振る舞いの定義である以上、間違ったテストはバグ修正を妨げ、テストだけが参照するコードはKISSに反して残り続ける。Issue #92 の棚卸しを、実測に基づく単位と手順で一度通す。

## What Changes

- テスト以外から参照されていないコードと、それを守っているテストを削除する。対象は `database.ts`、`transit-manager.ts`、`route-search-state.ts` と各テスト、あわせて約500行。
- 対象実装をモックして自分が呼んだ回数を確認するだけのテストを削除する。
- 245のテストファイルを責務で16単位に束ね、各単位を仕様、実装、テストの三点で棚卸しする。各テストを残す、強化、修正、削除に分類し、判定の根拠を要件または独立源に紐づける。
- テストが対象実装を実際に検査することを、`test-infrastructure` の要件として追加する。
- 再発防止として、テストのオラクルを検査する契約テストを `__tests__/` に追加する。
- 変異テストは対象モジュールを絞って一度だけ実行し、CIには入れない。依存は追加しない。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `test-infrastructure`: テストが対象実装を実際に検査すること、モックの呼び出し回数だけを根拠にしないこと、テストだけが参照するモジュールを残さないことを要件として追加する。

## Impact

- 削除: `src/lib/db/database.ts`、`src/lib/db/transit-manager.ts`、`src/lib/transit/route-search-state.ts`、`src/lib/db/__tests__/database.test.ts`、`src/lib/transit/__tests__/route-search-state.test.ts`
- 追加: `__tests__/test-oracle-contract.test.ts`
- 仕様: `openspec/specs/test-infrastructure/spec.md` に要件を追加
- 変更しない: 経路探索の振る舞い、API契約、依存パッケージ
