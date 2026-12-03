## MODIFIED Requirements

### Requirement: 徒歩ネットワークartifactの形式

徒歩ネットワークは、Git管理外の`data/state/walk-network.json`へ起動時に生成する生成物として保持しなければならない（MUST）。ファイルはノード、エッジ、階段エッジの3つの配列を持ち、ノードは`[OSMノードID, 緯度×10^6, 経度×10^6]`、エッジは両端のOSMノードIDの組`[a, b]`、階段エッジは階段であるエッジの組`[a, b]`とする（MUST）。階段エッジは必ずエッジにも含まれる（MUST）。エッジの長さは両端の座標からハバーサインで求める。1要素を1行に書き、要素の並びはIDの昇順とする（MUST）。ファイルは、`version`、`generatedAt`、`osmExtractAt`、`inputsDigest` を持つ封筒を含む（MUST）。`version`は読み込み側のコードが定める版と一致しなければならない（MUST）。

#### Scenario: 徒歩ネットワークを読む

- **WHEN** 実行時が`data/state/walk-network.json`を読む
- **THEN** ノードのOSMノードIDと座標、およびエッジの両端のIDが得られる
- **THEN** エッジのうち階段であるものの一覧が得られる
- **THEN** 各エッジの長さは両端の座標から計算できる
- **THEN** 封筒から`version`、`generatedAt`、`osmExtractAt`、`inputsDigest` が得られる

#### Scenario: 同じ入力から作り直す

- **WHEN** 同じOSM抽出から徒歩ネットワークを作り直す
- **THEN** ノード、エッジ、階段エッジの並びは前回と同じになる

#### Scenario: 階段エッジがエッジにない

- **WHEN** 階段エッジの端点の組がエッジの一覧にない
- **THEN** artifactの形式が不正であるとして読み込みに失敗する

#### Scenario: 封筒のないartifactを読む

- **WHEN** 封筒を持たない、または`version`がコードの版と異なる徒歩ネットワークを読む
- **THEN** artifactの形式が不正であるとして読み込みに失敗する

### Requirement: 徒歩ネットワークの更新と出典

徒歩ネットワークは、`npm run prepare-data` の起動時の準備と、作業者の明示的なコマンド`npm run update-walk-network`で更新しなければならない（MUST）。更新は地点索引と同じOSM抽出のキャッシュを `data/state/cache/` で共用する（MUST）。起動時の準備は、生成物の再利用条件を満たすときだけ取得も生成も省く（MUST）。fileの内容が前回と同じときは書き換えず、そのことを報告する（MUST）。

#### Scenario: 作業者が更新する

- **WHEN** 作業者が`npm run update-walk-network`を実行する
- **THEN** 地点索引と同じキャッシュのOSM抽出から徒歩ネットワークを生成し、`data/state/walk-network.json`を書き換える

#### Scenario: 内容が変わっていない

- **WHEN** 更新コマンドを実行し、生成結果が前回と同じである
- **THEN** ファイルを書き換えず、書き換えなかったことを報告する

#### Scenario: ビルドする

- **WHEN** アプリケーションをビルドする
- **THEN** 徒歩ネットワークを取得せず、生成もしない

#### Scenario: 起動時の準備で生成物が新しい

- **WHEN** 起動時の準備が、版の一致と30日以内と入力の一致を確認する
- **THEN** 外部から徒歩ネットワークを取得せず、生成物をそのまま読む

### Requirement: 徒歩ネットワークを読めないときの挙動

徒歩ネットワークを読み込めない、または形式が不正なときは、経路検索をエラーとして返さなければならない（MUST）。直線距離による判定へ切り替えてはならない（MUST NOT）。

#### Scenario: artifactがない

- **WHEN** `data/state/walk-network.json`が存在しない状態で経路検索をする
- **THEN** 検索はエラーを返し、直線距離で経路を返さない

#### Scenario: artifactが壊れている

- **WHEN** artifactの形式が不正である
- **THEN** 検索はエラーを返し、外部サービスへ代替の要求を送らない
