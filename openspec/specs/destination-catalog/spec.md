# destination-catalog Specification

## Purpose
ルートページと場所検索ページが共有する目的地目録を、公開JSON-LDのID参照として維持し、ルートページに掲載する候補を明示的に選ぶ。

## Requirements

### Requirement: 公開JSON-LDのIDによる同一性

目録の各entry MUST `urn:uuid:`形式のIDを持ち、同じIDを重複して持ってはならない（MUST NOT）。IDは公開JSON-LDのrecordを指す。名前は人間用の任意コメントであり、同一性と表示の判定に使ってはならない（MUST NOT）。

#### Scenario: IDでentryを識別する

- **WHEN** 目録のentryを読む
- **THEN** IDが同一性を示し、名前は表示用として扱われる

#### Scenario: 重複IDを拒否する

- **WHEN** 同じIDを持つentryが2つある
- **THEN** 目録の検証は失敗する

### Requirement: 徒歩圏と名前解決による候補抽出

目録の更新は、経路検索の停留所選択と同じ徒歩ネットワーク上の徒歩距離を使い、`TRANSIT_PARAMS.MAX_WALK_TO_STOP_METERS`（750m）以内のrecordだけを候補にしなければならない（MUST）。直線距離に√2を掛けた補正徒歩距離で判定してはならない（MUST NOT）。上限ちょうどの距離は候補に含める。候補の名前は、`rdfs:seeAlso`にあるOSM要素の`name`を使う（MUST）。OSM名を解決できないrecordは、既存entryの名前がある場合に限り候補にし、既存entryがなければ候補にしない（MUST）。

#### Scenario: 上限以内のrecordを候補にする

- **WHEN** 最寄り停留所までの徒歩距離が537mである
- **THEN** そのrecordは目録の候補になる

#### Scenario: 上限超のrecordを候補にしない

- **WHEN** 最寄り停留所までの徒歩距離が750mを超える
- **THEN** そのrecordは目録に追加されない

#### Scenario: OSM関連付けのない新しいrecordを候補にしない

- **WHEN** recordが`rdfs:seeAlso`にOSM要素を持たず、既存entryもない
- **THEN** そのrecordは目録に追加されない

#### Scenario: OSM名がない既存entryを候補に残す

- **WHEN** recordのOSM要素に空でない`name`がなく、既存entryの名前がある
- **THEN** そのrecordは候補になり、既存entryの名前をコメントとして保つ

#### Scenario: 掲載entryが徒歩圏外になる

- **WHEN** 既存の掲載entryが750mを超える
- **THEN** 目録の更新はそのIDを報告し、目録から除く

### Requirement: ルートページ掲載の明示的な選択

目録の各entry MUST `includeInRouteForm`を持つ。新しいentryの初期値は`false`とする。ルートページは`includeInRouteForm`が`true`のentryだけを表示しなければならない（MUST）。

#### Scenario: 新しい候補を掲載しない

- **WHEN** 候補が追加され、`includeInRouteForm`を指定しない
- **THEN** `false`で追加され、ルートページに表示されない

#### Scenario: 掲載を選んだentryを表示する

- **WHEN** entryの`includeInRouteForm`が`true`である
- **THEN** ルートページはそのentryを表示する

### Requirement: 目録更新での掲載選択の保持

目録の再更新は、同じIDが残るentryの`includeInRouteForm`を保持しなければならない（MUST）。名前は人間用のコメントであり、更新時にOSMの名前で置き換えてよい。OSM名がないentryは既存の名前を保つ。新しい候補は`false`で追加する。掲載entryが徒歩圏外になった、または公開JSON-LDから消えたときは、そのIDを報告する。

#### Scenario: 既存entryの掲載選択を保持する

- **WHEN** 既存entryが候補に残る
- **THEN** そのentryの`includeInRouteForm`は変わらない

#### Scenario: 新しい候補を未掲載で追加する

- **WHEN** 新しいrecordが候補になる
- **THEN** `includeInRouteForm: false`で追加される

#### Scenario: 掲載entryが候補から外れる

- **WHEN** 掲載entryが候補から外れる
- **THEN** 目録の更新はそのIDを報告し、目録から除く


### Requirement: gif-poiコードによる表示グループ

ビルドは掲載entryを`gif-poi`コードごとの表示カテゴリへまとめ、`schema:DefinedTermSet`の`schema:hasDefinedTerm`の順に出力しなければならない（MUST）。カテゴリはコードを識別子とし、termの`schema:name`を表示名に持つ。複数のコードを持つ掲載entryは、各カテゴリへ同じentryを出力する。掲載entryのないカテゴリは出力しない。コードを統合したり、目録の値でカテゴリを上書きしたりしてはならない（MUST NOT）。

#### Scenario: コードに対応するグループへ出力する

- **WHEN** 掲載entryのコードがtermにある
- **THEN** そのentryはコードのカテゴリへtermの名前で出力される

#### Scenario: 空のグループを出力しない

- **WHEN** カテゴリに掲載entryがない
- **THEN** そのカテゴリはartifactに出力されない

#### Scenario: 語彙順で出力する

- **WHEN** 複数のカテゴリに掲載entryがある
- **THEN** カテゴリは`schema:hasDefinedTerm`の順に出力される

#### Scenario: 異なるコードを統合しない

- **WHEN** 掲載entryのコードがそれぞれ1302と1304である
- **THEN** それらは別々のカテゴリへ出力される

#### Scenario: 複数カテゴリのentryを各グループに出力する

- **WHEN** 掲載entryが2つのカテゴリtermを参照する
- **THEN** そのentryは両方のカテゴリへ同じ内容で出力される

#### Scenario: 未知のコードを拒否する

- **WHEN** Placeの`schema:keywords`が語彙にないtermを参照する
- **THEN** ビルドは失敗する

#### Scenario: 目録の値でカテゴリを変えない

- **WHEN** 目録のentryがグループの指定を持つ
- **THEN** ビルドはその値を使わず、コードのカテゴリへ出力する

### Requirement: OSMタグミラーからの表示名

ビルドはOSMタグミラーを取得し、掲載entryの`rdfs:seeAlso`にあるOSM要素の`name`を表示名に使わなければならない（MUST）。目録の名前は表示に使ってはならない（MUST NOT）。OSM関連付けまたは空でない`name`がない掲載entryは、そのentryをartifactに含めず、残りのentryで出力する（MUST）。ビルドを失敗させてはならない（MUST NOT）。

#### Scenario: OSMの名前を表示する

- **WHEN** 掲載entryのOSM要素に`name`がある
- **THEN** ルートページはその`name`を表示する

#### Scenario: 目録の名前を表示に使わない

- **WHEN** 目録の名前がOSMの`name`と異なる
- **THEN** ルートページはOSMの`name`を表示する

#### Scenario: 掲載entryのOSM名がない

- **WHEN** 掲載entryにOSM関連付けまたは空でない`name`がない
- **THEN** そのentryはartifactに含まれず、残りの掲載entryが出力される
- **THEN** ビルドは成功する

#### Scenario: OSMタグミラーを取得できない

- **WHEN** ビルドがOSMタグミラーを取得できない
- **THEN** ビルドは失敗する

### Requirement: 実行時の外部取得をしない

ルートページはビルドartifactだけを読み、目録または公開JSON-LDを実行時に取得してはならない（MUST NOT）。artifactが欠落または不正な場合は、外部へフォールバックせずデータエラーを表示する。

#### Scenario: artifactだけで表示する

- **WHEN** ルートページを表示する
- **THEN** ルートページはartifactのentryだけを使う

#### Scenario: artifactが欠落している

- **WHEN** artifactが欠落または不正である
- **THEN** ルートページはデータエラーを表示し、外部取得をしない

### Requirement: 公開グラフからの座標とカテゴリの解決

ビルドは公開グラフとOSMタグミラーを取得し、掲載entryのIDから座標とカテゴリtermを解決し、termの`gif-poi`コードと`schema:name`をカテゴリに使わなければならない（MUST）。IDが存在しない、座標が不正、参照先termがない、コードが4桁でない、コードが重複する場合はビルドを失敗させる（MUST）。カテゴリtermを1つも参照しない掲載entryは、そのentryだけを除外して残りで出力する（MUST）。公開グラフを取得できない場合もビルドを失敗させる（MUST）。旧`mainFacilities`、ハードコードしたグループ、実行時の外部取得へフォールバックしてはならない（MUST NOT）。

#### Scenario: 掲載IDの座標とカテゴリを解決する

- **WHEN** 掲載IDが公開グラフに存在し、カテゴリtermを参照する
- **THEN** artifactはそのIDの座標と分類を持つ

#### Scenario: 掲載IDが存在しない

- **WHEN** 掲載IDが公開グラフに存在しない
- **THEN** ビルドは失敗する

#### Scenario: カテゴリtermを参照しない

- **WHEN** 掲載entryのPlaceが`schema:keywords`を持たない
- **THEN** そのentryだけを除外し、残りのentryでビルドは成功する

#### Scenario: 公開グラフを取得できない

- **WHEN** ビルドが公開グラフを取得できない
- **THEN** ビルドは失敗し、旧データを使わない

#### Scenario: 参照先termがない

- **WHEN** Placeの`schema:keywords`がグラフにないtermを参照する
- **THEN** ビルドは失敗する

#### Scenario: termのコードが不正または重複する

- **WHEN** termの`gif-poi`コードが4桁でない、または同じコードのtermが2つある
- **THEN** ビルドは失敗する
### Requirement: 候補ごとの最寄り停留所までの徒歩距離

目録の各entryは、候補にしたときの最寄り停留所までの徒歩距離をメートルの整数で持たなければならない（MUST）。距離は、経路検索の停留所選択と同じ徒歩ネットワークで測る。同じIDが残るentryの距離は、更新のたびに測り直す。徒歩ネットワークから距離を求められないrecordは候補にしない。

#### Scenario: 候補の距離を記録する

- **WHEN** recordを候補にし、最寄り停留所までの徒歩距離が535mである
- **THEN** そのentryは`walkToStopMeters: 535`を持つ

#### Scenario: 残るentryの距離を測り直す

- **WHEN** 既存entryが候補に残り、徒歩距離が前回から変わる
- **THEN** entryの`walkToStopMeters`は新しい距離になる

#### Scenario: 距離を求められないrecord

- **WHEN** 徒歩ネットワークから最寄り停留所までの距離を求められない
- **THEN** そのrecordは候補にしない

### Requirement: フォーム向けの施設IDの保持

ビルドは、フォームの施設一覧に出力する各項目に、公開JSON-LDの施設IDを `urn:uuid:` 形式で保持しなければならない（MUST）。同じ施設を複数のカテゴリに出力するときも、同じIDを使わなければならない（MUST）。フォームに出力するIDは、同じ生成物の場所詳細データで解決できなければならない（MUST）。

#### Scenario: 複数カテゴリから同じ施設を選べる

- **WHEN** 掲載施設が複数のカテゴリに属する
- **THEN** 各カテゴリの項目は、同じ場所詳細レコードを指す施設IDを持つ

### Requirement: 施設データのOSM要素による索引の同一性

ビルドは、名前索引に載せる各候補のOSM要素を、施設データの各レコードが持つOSM要素の主張に従って決めなければならない（MUST）。主張のある候補は、同じ名前と街区に対応する要素が複数あっても、主張された要素をその候補の要素とする（MUST）。主張のない候補は、対応する要素が一つだけのときに限りその要素を持ち、複数あるときは要素を持たない（MUST NOT）。車いすタグと要素は、候補が指す要素のタグから取る（MUST）。

二つの施設レコードが同じOSM要素を主張してはならない（MUST NOT）。ビルドはこれを検出したとき、索引を書き出さずに失敗しなければならない（MUST）。

#### Scenario: 同じ街区に複数の要素がある施設を決める

- **WHEN** 施設の名前と街区に対応するOSM要素が複数あり、その施設レコードが一つを指している
- **THEN** その候補の要素は、レコードが指す要素になる

#### Scenario: 主張のない候補に要素を付けない

- **WHEN** 主張のない候補に同じ街区の要素が複数対応する
- **THEN** その候補はOSM要素を持たない

#### Scenario: 一つの要素を二つの施設が主張する

- **WHEN** 二つの施設レコードが同じOSM要素を指している
- **THEN** ビルドは索引の生成を失敗させ、どの要素が重複したかを報告する
