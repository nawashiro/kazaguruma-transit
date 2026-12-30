# Proposal

## Why

OSMでは、駅・店・施設そのものがトイレを持つことを`toilets=yes`や`toilets:wheelchair`で表すことがある。現在のトイレ表示は`amenity=toilets`の要素だけを拾うため、こうした地物に紐づくトイレが最寄りトイレの候補から漏れている。車いす利用者が経路や目的地の周辺で使えるトイレを探すとき、公衆トイレと同等に扱われる必要がある。

## What Changes

- OSM抽出から拾うトイレに、`amenity=toilets`の要素に加えて`toilets`または`toilets:*`のタグを持つnodeとwayを含める。`toilets=no`と`toilets=separate`は除き、relationは対象外のままとする。
- 地物に紐づくトイレの車いす状態・利用条件・料金は、宿主の`wheelchair`・`access`・`fee`ではなく`toilets:wheelchair`・`toilets:access`・`toilets:fee`だけから読む。書かれていない値は推測せず、情報なし・注意なしとする。`toilets:access`がprivateまたはnoの要素は除く。
- トイレ情報の生成物に`name`を持たせ、単独トイレと紐づくトイレのどちらも、名前があれば行の先頭に表示する。**BREAKING**: 生成物のスキーマ版を上げ、旧版の生成物は再利用せず作り直す。
- 候補の選択、300mの徒歩距離、車いす対応トイレの階段優先、同じ要素の重複排除、行の残りの並び、WheelMapとGoogleマップのリンク、出典は変えない。

## Capabilities

### New Capabilities

なし

### Modified Capabilities

- `nearby-toilets`: トイレとして拾う要素の条件、地物に紐づくトイレの属性の読み方、名前の生成と表示を追加する。

## Impact

OSMのトイレ抽出と生成スクリプト、トイレ情報の生成物とその読み込み、徒歩圏内のトイレの選択結果、場所詳細・経路結果・MCPのトイレ表示、印刷地図に描かれるトイレの候補（選択規則は同じままで、地物に紐づくトイレも対象になる）、関連するテストに影響する。
