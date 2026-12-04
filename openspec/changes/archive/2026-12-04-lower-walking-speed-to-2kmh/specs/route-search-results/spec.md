# Spec Delta

## ADDED Requirements

### Requirement: 徒歩の案内文に時間を示さない

結果ページの徒歩の案内文は、徒歩距離だけを示さなければならない（MUST）。徒歩時間を示してはならない（MUST NOT）。徒歩距離は`TRANSIT_PARAMS.MAX_WALK_TO_STOP_METERS`から取り、文面へ数値を直接書いてはならない（MUST NOT）。

#### Scenario: 上限を超える地点を選ぶ

- **WHEN** 目的地の最寄り停留所までの徒歩距離が939mである
- **THEN** 結果ページは目的地がバス停から939mであることを示す
- **THEN** 案内文は「バス停から750m以内の地点を選んでください」と示す
- **THEN** 案内文に徒歩時間を示さない

#### Scenario: 上限の距離を変える

- **WHEN** 停留所候補の徒歩距離の上限を750mから別の値へ変える
- **THEN** 案内文の距離も同じ値になる
