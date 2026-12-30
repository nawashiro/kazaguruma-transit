# Spec Delta

## MODIFIED Requirements

### Requirement: OSMからのトイレ情報の生成

準備の処理はOSM抽出から`amenity=toilets`のnodeとway、および`toilets`または`toilets:*`のタグを持つnodeとwayを拾い、要素の種類とID、座標、車いすタグ、利用条件、料金、`name`をトイレの生成物へ書かなければならない（MUST）。`amenity=toilets`の要素を単独トイレ、それ以外の地物で`toilets`または`toilets:*`のタグにより表されたトイレを地物に紐づくトイレとする。`toilets=no`と`toilets=separate`の要素は拾ってはならない（MUST NOT）。relationは対象外とする（MUST）。実行時にWheelMapまたはOSMへ取得要求をしてはならない（MUST NOT）。

#### Scenario: トイレのnodeを拾う

- **WHEN** OSM抽出に`amenity=toilets`のnodeがある
- **THEN** トイレの生成物にそのnodeの種類とID、座標、タグの値が入る

#### Scenario: トイレのwayを拾う

- **WHEN** OSM抽出に`amenity=toilets`のwayがある
- **THEN** トイレの生成物にそのwayの種類とID、代表点の座標、タグの値が入る

#### Scenario: 地物に紐づくトイレを拾う

- **WHEN** OSM抽出に`amenity=toilets`ではなく`toilets=yes`のタグを持つ地物がある
- **THEN** トイレの生成物にその地物の種類とID、座標、トイレの属性、名前が入る

#### Scenario: toilets:wheelchairだけの地物を拾う

- **WHEN** OSM抽出に`toilets`キーが無く`toilets:wheelchair`を持つ地物がある
- **THEN** トイレの生成物にその地物が入る

#### Scenario: 名前を拾う

- **WHEN** OSM抽出に`name`を持つトイレの要素がある
- **THEN** トイレの生成物にその名前が入る

#### Scenario: toiletsがnoの地物を拾わない

- **WHEN** OSM抽出に`toilets=no`の地物がある
- **THEN** トイレの生成物にその地物は入らない

#### Scenario: toiletsがseparateの地物を拾わない

- **WHEN** OSM抽出に`toilets=separate`の地物がある
- **THEN** トイレの生成物にその地物は入らない

#### Scenario: relationを対象にしない

- **WHEN** OSM抽出に`amenity=toilets`のrelationがある
- **THEN** トイレの生成物にそのrelationは入らない

#### Scenario: 実行時に取得しない

- **WHEN** ページを表示する
- **THEN** トイレの情報は生成物だけから読み、WheelMapまたはOSMへ要求を送らない

### Requirement: 対象トイレと利用条件の扱い

トイレの生成物は、単独トイレでは`access=private`と`access=no`の要素を、地物に紐づくトイレでは`toilets:access=private`と`toilets:access=no`の要素を除かなければならない（MUST）。利用条件は単独トイレの`access=customers`と地物に紐づくトイレの`toilets:access=customers`で表示し、有料は単独トイレの`fee=yes`と地物に紐づくトイレの`toilets:fee=yes`で表示しなければならない（MUST）。宿主の`access`と`fee`を地物に紐づくトイレの利用条件と料金に使ってはならない（MUST NOT）。どちらも表示しないことで要素を除外してはならない（MUST NOT）。

#### Scenario: 個人用と利用不可を除く

- **WHEN** `access=private`または`access=no`の単独トイレがある
- **THEN** そのトイレは徒歩圏内の一覧に現れない

#### Scenario: 紐づくトイレの個人用と利用不可を除く

- **WHEN** `toilets:access=private`または`toilets:access=no`の地物に紐づくトイレがある
- **THEN** そのトイレは徒歩圏内の一覧に現れない

#### Scenario: 利用条件のあるトイレを出す

- **WHEN** `access=customers`の単独トイレが徒歩圏内にある
- **THEN** そのトイレを一覧に出し、利用条件があることを示す

#### Scenario: 紐づくトイレの利用条件を出す

- **WHEN** `toilets:access=customers`の地物に紐づくトイレが徒歩圏内にある
- **THEN** そのトイレを一覧に出し、利用条件があることを示す

#### Scenario: 有料のトイレを出す

- **WHEN** `fee=yes`の単独トイレが徒歩圏内にある
- **THEN** そのトイレを一覧に出し、有料であることを示す

#### Scenario: 紐づくトイレの有料を出す

- **WHEN** `toilets:fee=yes`の地物に紐づくトイレが徒歩圏内にある
- **THEN** そのトイレを一覧に出し、有料であることを示す

#### Scenario: どちらでもないトイレを出す

- **WHEN** 利用条件と料金のタグが未設定のトイレが徒歩圏内にある
- **THEN** そのトイレを一覧に出し、利用条件と料金の注意を付けない

#### Scenario: 宿主のaccessとfeeを使わない

- **WHEN** 宿主が`access=customers`かつ`fee=yes`で、`toilets:access`と`toilets:fee`が無い地物に紐づくトイレがある
- **THEN** そのトイレに利用条件と料金の注意を付けない

### Requirement: トイレの車いす状態の判定

単独トイレの車いす状態は`wheelchair`を優先し、無ければ`toilets:wheelchair`を使わなければならない（MUST）。地物に紐づくトイレの車いす状態は`toilets:wheelchair`だけを使い、宿主の`wheelchair`を使ってはならない（MUST NOT）。`yes`と`limited`を車いすで利用できるトイレとして扱い、`no`と未設定または未知の値を車いす対応として扱ってはならない（MUST NOT）。表示には施設の入口や部屋の段差を説明する文言を使ってはならない（MUST NOT）。

#### Scenario: wheelchairがyesのトイレ

- **WHEN** 単独トイレの`wheelchair`が`yes`である
- **THEN** そのトイレは車いす対応として表示され、車いす対応の状態を示す

#### Scenario: wheelchairがlimitedのトイレ

- **WHEN** 単独トイレの`wheelchair`が`limited`である
- **THEN** そのトイレは車いす対応として扱われ、一部対応の状態を示す

#### Scenario: wheelchairが無くtoilets:wheelchairがある

- **WHEN** 単独トイレに`wheelchair`が無く、`toilets:wheelchair`が`yes`である
- **THEN** そのトイレは車いす対応として表示される

#### Scenario: wheelchairとtoilets:wheelchairが食い違う

- **WHEN** 単独トイレの`wheelchair`が`no`で、`toilets:wheelchair`が`yes`である
- **THEN** `wheelchair`の値を優先し、車いす対応として扱わない

#### Scenario: 紐づくトイレのtoilets:wheelchairがyes

- **WHEN** 地物に紐づくトイレの`toilets:wheelchair`が`yes`である
- **THEN** そのトイレは車いす対応として表示される

#### Scenario: 紐づくトイレで宿主のwheelchairを使わない

- **WHEN** 宿主の`wheelchair`が`yes`で、地物に紐づくトイレに`toilets:wheelchair`が無い
- **THEN** そのトイレは車いす対応として扱わず、状態が情報なしであることを示す

#### Scenario: 宿主のwheelchairとtoilets:wheelchairが食い違う

- **WHEN** 宿主の`wheelchair`が`yes`で、地物に紐づくトイレの`toilets:wheelchair`が`no`である
- **THEN** そのトイレは車いす非対応として表示する

#### Scenario: 状態が情報なしのトイレ

- **WHEN** トイレに車いす状態のタグが無い
- **THEN** そのトイレは車いす対応として扱わず、状態が情報なしであることを示す

#### Scenario: 施設の説明文を使わない

- **WHEN** 車いす対応のトイレを表示する
- **THEN** 入口や部屋に段差がないことを説明する施設向けの文言を表示しない

### Requirement: トイレの行の並び

トイレの各行は、`name`があれば名前を先頭に置き、その下に上から順に、車いす状態、徒歩距離とGoogleマップのリンク、階段と坂の警告、車いす情報の編集リンクを表示しなければならない（MUST）。名前が無いときは名前の欄を表示してはならない（MUST NOT）。各行に「トイレ」という可視の見出し語を表示してはならない（MUST NOT）。徒歩距離はメートルの整数で示し、その行にトイレの位置を開くGoogleマップのリンクを置く（MUST）。編集リンクとGoogleマップのリンクは通常のリンクとして表示し、ボタンにしてはならない（MUST NOT）。利用条件と料金の注意は状態と同じ行に表示する（MUST）。

#### Scenario: 車いす状態が分かるトイレの行

- **WHEN** 名前の無い、徒歩120m先の車いす対応トイレを表示する
- **THEN** 上から「車いす対応」、「120m」と「Googleマップ」、警告、「車いす情報を編集する（WheelMapを開きます）」の順に表示する

#### Scenario: 名前のあるトイレの行

- **WHEN** 名前のあるトイレを表示する
- **THEN** 名前を車いす状態より上に表示する

#### Scenario: 名前の無いトイレの行

- **WHEN** 名前の無いトイレを表示する
- **THEN** 名前の欄を表示しない

#### Scenario: 警告の後に編集リンクを置く

- **WHEN** 階段と坂の警告があるトイレを表示する
- **THEN** 徒歩距離とGoogleマップのリンクの後に警告を置き、その後に編集リンクを置く

#### Scenario: 行にトイレの見出し語を付けない

- **WHEN** トイレの行を表示する
- **THEN** 行に「トイレ」という可視の見出し語を表示しない

#### Scenario: 通常のリンクで表示する

- **WHEN** 車いす情報の編集リンクとGoogleマップのリンクを表示する
- **THEN** どちらもボタンではなく通常のリンクとして表示する

#### Scenario: 徒歩距離とGoogleマップを同じ行に置く

- **WHEN** 徒歩120m先のトイレを表示する
- **THEN** 「徒歩120m」とトイレの位置を開く「Googleマップ」のリンクが同じ行に並ぶ

#### Scenario: 利用条件と料金を添える

- **WHEN** 利用条件と料金の注意があるトイレを表示する
- **THEN** 利用条件があることと有料であることを状態と同じ行に表示する

### Requirement: トイレの編集リンクと地図リンク

編集リンクはnodeを`https://wheelmap.org/nodes/{id}`、wayを`https://wheelmap.org/nodes/-{id}`へ向け、新しいタブで開き、`rel="noopener noreferrer"`を付ける（MUST）。可視文言は車いすの状態が分かるとき「車いす情報を編集する（WheelMapを開きます）」、情報なしのとき「車いす情報を追加する（WheelMapを開きます）」とする（MUST）。Googleマップのリンクはトイレの座標を開き、同じく新しいタブで開き、`rel="noopener noreferrer"`を付ける（MUST）。OpenStreetMapの出典は、トイレの節の最後に一度だけ表示しなければならない（MUST）。出典をトイレの行ごとに繰り返してはならない（MUST NOT）。同じ画面に複数のトイレがあっても読み上げで区別できるよう、編集リンクとGoogleマップのリンクの読み上げ名には、そのトイレの徒歩距離と車いすの状態を含めなければならない（MUST）。名前があるトイレでは、読み上げ名にその名前も含めなければならない（MUST）。

#### Scenario: nodeの編集リンク

- **WHEN** nodeのトイレを表示する
- **THEN** 編集リンクは`https://wheelmap.org/nodes/{id}`を指し、可視文言は「車いす情報を編集する（WheelMapを開きます）」になる

#### Scenario: wayの編集リンク

- **WHEN** wayのトイレを表示する
- **THEN** 編集リンクは`https://wheelmap.org/nodes/-{id}`を指す

#### Scenario: 情報なしの編集リンク

- **WHEN** 車いすの状態が情報なしのトイレを表示する
- **THEN** 可視文言は「車いす情報を追加する（WheelMapを開きます）」になる

#### Scenario: Googleマップのリンク

- **WHEN** 緯度35.69、経度139.75のトイレを表示する
- **THEN** Googleマップのリンクは`https://www.google.com/maps?q=35.69,139.75`を指す

#### Scenario: 新しいタブで開く

- **WHEN** 編集リンクとGoogleマップのリンクを表示する
- **THEN** どちらも新しいタブで開き、`rel="noopener noreferrer"`を持ち、新しいタブで開くことを支援技術へ伝える

#### Scenario: 読み上げ名でトイレを区別する

- **WHEN** 徒歩120m先の車いす対応トイレを表示する
- **THEN** 編集リンクとGoogleマップのリンクの読み上げ名に「120m」と「車いす対応」が含まれる

#### Scenario: 読み上げ名に名前を含める

- **WHEN** 名前のある徒歩120m先の車いす対応トイレを表示する
- **THEN** 編集リンクとGoogleマップのリンクの読み上げ名にその名前が含まれる

#### Scenario: 出典を節の最後に一度だけ表示する

- **WHEN** 同じ節に複数のトイレを表示する
- **THEN** OpenStreetMapの出典は節の最後に1回だけ表示し、行ごとに繰り返さない
