# Design

## Context

`docs/explanation/polis-consensus-algorithm.md` は、分析が空結果を返す条件として「参加者が2人未満」「投稿が2件未満」を挙げている。`PolisConsensus.runAnalysis` は `participantIds.length < 2 || topicIds.length < 2` で空の結果を返す。動機は `proposal.md` を参照する。

対象テストのfixtureは参加者2人・投稿2件で、分析は実行される。しかし検査は `toHaveProperty` だけで、結果の中身を主張していない。`console.log` はその確認作業の残骸である。

## Goals / Non-Goals

**Goals:**

- `console.log` を残さない。
- 参加者2人・投稿2件の境界で分析が実行されること、その直下で空になることを検査する。

**Non-Goals:**

- 合意スコアの厳密値の固定。
- 他のテストのログ出力の整理。
- 実装コードの変更。

## Decisions

### 削除ではなく、境界の検査へ置き換える

テストの意図は「最小要件を満たすとき分析が動く」ことの確認であり、境界の回帰テストとして価値がある。単純削除は境界の検査を失い、テスト総数の削減自体は目的ではないため却下する。

表形式で3ケースを並べる。

| 参加者 | 投稿 | 期待 |
|--------|------|------|
| 2人 | 2件 | `groupAwareConsensus` のキーが両方の投稿と一致する |
| 1人 | 2件 | `groupAwareConsensus` が空 |
| 2人 | 1件 | `groupAwareConsensus` が空 |

### 厳密値ではなく構造を検査する

現行の合意スコアの式は仕様として文書化されていない。実装の出力を期待値にすると実装の誤りを固定する。したがって、境界の内側ではキーの一致と値が有限であることだけを検査する。

### ログの掃除は対象ファイルに限る

`legacy-provider-runtime-import.test.tsx` の `console.warn` / `console.info` は契約のソフト検証を人へ伝える出力、`scripts/__tests__/import-gtfs.*` の `console.error` はCLI文字列内の失敗報告である。どちらもデバッグ残骸ではないため変更しない。

## Risks / Trade-offs

- [境界の内側のfixtureでkmeansが乱数初期化により不安定になる] → このfixtureは2クラスタの代表コメントを要求しない。検査はキーと値の有限性に限定し、クラスタIDに依存させない。
- [書き換えで既存の意図を落とす] → 元のfixture（user1が2票、user2が1票）をそのまま境界の内側ケースに使う。

## Open Questions

なし。
