# Tasks

## 1. 退行テストを固定する

- [x] 1.1 `src/lib/transit/__tests__/route-result-ranking.test.ts` に、到着時刻指定で同費用の15時50分着と18時00分着を渡すと18時00分着を選ぶテストを追加し、現行実装で失敗することを確認する
- [x] 1.2 `src/lib/transit/__tests__/transit-service-stops.test.ts` の到着時刻指定のテストを、同費用で到着の異なる2候補から遅い到着を選ぶことを確かめる内容へ強め、失敗することを確認する

## 2. 同値比較を検索条件で切り替える

- [x] 2.1 `src/lib/transit/route-result-ranking.ts` の `isBetter` を、出発時刻指定では到着の早い方、到着時刻指定では到着の遅い方を先に比べるよう変更し、1.1と1.2のテストが通ることを確認する
- [x] 2.2 到着が同じときの総徒歩距離の比較を現行の順序に保ち、`route-result-ranking` の徒歩距離の既存テストが通ることを確認する
- [x] 2.3 到着時刻指定で指定時刻を過ぎる候補を除外する既存のテストと、1.2のサービスレベルのテストが通ることを確認する

## 3. 既存の挙動と仕様を検証する

- [x] 3.1 `npm run test:unit -- route-result-ranking` と `npm run test:unit -- transit-service-stops` を通し、出発時刻指定の同値比較と到着時刻の上限の既存テストが変わらないことを確認する
- [x] 3.2 `npm run typecheck` と `npm run lint` を通す
- [x] 3.3 `openspec validate fix-arrival-route-tiebreak --strict` を通し、仕様の差分と実装の向きが一致することを確認する

## Workflow follow-up

- レビュー要件を満たしたら `fix-arrival-route-tiebreak` をアーカイブし、`route-selection` と `route-cost` の仕様へ反映する。
- アーカイブ後に `openspec validate --all --strict` で仕様全体を確認する。
