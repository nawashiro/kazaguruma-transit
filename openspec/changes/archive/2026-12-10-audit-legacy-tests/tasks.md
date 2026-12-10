# Tasks

## 1. 死コードと恒真テストの削除

- [x] 1.1 `src/lib/db/database.ts`、`src/lib/db/transit-manager.ts`、`src/lib/db/__tests__/database.test.ts` を削除し、`npm test`、`npm run typecheck`、`npm run lint` が通ることを確認する
- [x] 1.2 `src/lib/transit/route-search-state.ts` と `src/lib/transit/__tests__/route-search-state.test.ts` を削除し、`route-search-results` の要件に反するクライアント reducer が残っていないことを `grep -r route-search-state src` で確認する
- [x] 1.3 `__mocks__/lib/api/rate-limit-middleware.ts` が全ページテストの前提として使われ続けていることを確認し、削除対象に含めていないことを記録する

## 2. オラクル契約テスト

- [x] 2.1 `__tests__/test-oracle-contract.test.ts` を追加し、対象クラスのメソッドを `spyOn` しているテストを検出する。`npx jest --testPathPattern test-oracle-contract` が通り、違反を1件仕込むと落ちることを確認する
- [x] 2.2 境界の副作用を検査するテストを許容し、対象実装自身の呼び出し回数だけを根拠にするテストを2.1のスパイ検出で捕まえる。既存スイート2,480ケースで偽陽性が出ないことを `npm test` で確認する
- [x] 2.3 同じテストに、テスト以外から参照されない `src/lib` モジュールの検出を追加し、`scripts` と設定からの参照を除外する。検出結果が0件であることを確認する
- [x] 2.4 例外として、`HTMLAnchorElement.prototype.click`、`server-only`、`next/navigation` のモックを明示し、除外の理由をテスト内のコメントに書く

## 3. 監査台帳の作成

- [x] 3.1 16単位を確定し、各単位について対象ディレクトリ、テストファイル数、対応する `openspec/specs` の capability を台帳に列挙する
- [x] 3.2 各単位を、状態と異常系、オラクル強度、仕様適合の3つの観点で読み、判定と根拠の `file:line` を台帳に記録する
- [x] 3.3 各指摘を独立した反証で再検査し、反証を通過したものだけを台帳に残す
- [x] 3.4 台帳を重大度順に並べ、Issue #92 のレビュー単位表として提示する

## 4. 裁定と修正

- [x] 4.1 仕様と矛盾するテストを仕様に合わせて修正し、`npm test` が通ることを確認する。振る舞いの定義が変わる場合は別の OpenSpec change に分ける
- [x] 4.2 弱いテストに、戻り値、状態、画面出力のいずれかの検査を追加し、対象の分岐を変異させると落ちることを確認する
- [x] 4.3 対応する要件がないテストを削除し、削除後の `npm test` と `npm run typecheck` が通ることを確認する
- [x] 4.4 仕様が沈黙する判定を一覧にして人間の判断を仰ぎ、結論を台帳に反映する

## 5. 変異テスト

- [x] 5.1 対象モジュールを3つに絞り、比較演算子の反転、境界の入れ替え、ガード削除、エラー遷移削除、既定値変更、早期 return の挿入を行う一時スクリプトを作る。対象1ファイルのテストが `jest --testPathPattern` で実行できることを確認する
- [x] 5.2 変異を実行し、killed、equivalent、survivor に分類して台帳に記録する
- [x] 5.3 survivor のうち、振る舞いが変わるものを回帰テストとして追加し、変異版で落ちることを確認する

## 6. 統合検証

- [x] 6.1 契約テストに違反するテストを一時的に置き、`npm test` が落ちることを確認してから取り除く
- [x] 6.2 `npm test`、`npm run typecheck`、`npm run lint` を実行し、すべて通ることを確認する
- [x] 6.3 `openspec validate audit-legacy-tests --strict` が通ることを確認する

## Workflow follow-up

- 監査台帳の判定を Issue #92 にコメントとして残す。
- 仕様の差分をレビューしたうえで、この change をアーカイブする。
