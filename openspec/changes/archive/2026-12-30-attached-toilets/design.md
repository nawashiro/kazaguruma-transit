# Design

## Context

See proposal.md — Why. トイレ抽出は`scripts/lib/toilet-extract.ts`にあり、`amenity=toilets`のnodeとwayだけを`data/state/toilets.json`へ書いている。実行時は`src/lib/location/nearby-toilets.ts`が生成物を徒歩ネットワークの多点探索に載せ、`NearbyToilet`を作って場所詳細・経路結果・MCP・印刷地図へ渡す。表示は`src/components/features/NearbyToiletList.tsx`が担当し、行の編集リンクはWheelMapへ向ける。

WheelMapは要素の`wheelchair`だけでなく`toilets:wheelchair`も編集できる（wheelmap-frontendの`ToiletsWheelchairEditor`）。そのため紐づくトイレでも編集先はWheelMapのままでよい。

JP-13の抽出では、`amenity=toilets`のnode/wayが4,530件、それ以外で`toilets`または`toilets:*`を持つnode/wayが1,221件あった。うち730件は`toilets`キーが無く`toilets:wheelchair`だけを持ち、多くが駅である。宿主の`wheelchair`と`toilets:wheelchair`が食い違うものは335件あった。

## Goals / Non-Goals

**Goals:**

- 地物に紐づくトイレを、単独トイレと同じ候補・選択規則・行の形式で扱う。
- 宿主の施設属性をトイレの属性として表示しない。
- 名前があるトイレを名前で区別できるようにする。

**Non-Goals:**

- 施設内のトイレの正確な位置を求めること。距離と地図リンクは宿主の要素の座標を使う。
- 同じ施設の駅ノードと内部の`amenity=toilets`を近さで重複排除すること。
- `toilets:access`などが無いときに利用条件を推測すること。
- relationのトイレを扱うこと。
- WheelMapの編集先や文言を変えること。

## Decisions

### 抽出の条件はトイレのタグの有無で決める

抽出対象は`amenity=toilets`の要素、または`toilets`・`toilets:*`のタグを1つでも持つ要素とする。`toilets=no`と`toilets=separate`は、`amenity=toilets`であっても候補から外す。relationは従来どおり拾わない。

`toilets:access`や`toilets:wheelchair`だけを持つ要素も対象に含める。JP-13では`toilets:wheelchair`だけの駅ノードが730件あり、これらを落とすと駅のトイレがほとんど拾えなくなるためである。`toilets=separate`は別要素にマップされている合図なので、二重表示を避けるため外す。

### 単独トイレと紐づくトイレで属性の読み方を分ける

抽出時に、`amenity=toilets`なら単独トイレ、それ以外なら地物に紐づくトイレとして扱い、次のように値を解決してから生成物へ書く。

- 車いす状態：単独は`wheelchair`を優先し、無ければ`toilets:wheelchair`。紐づくものは`toilets:wheelchair`だけ。
- 利用条件：単独は`access=customers`、紐づくものは`toilets:access=customers`。
- 料金：単独は`fee=yes`、紐づくものは`toilets:fee=yes`。
- 除外：単独は`access`がprivate/no、紐づくものは`toilets:access`がprivate/no。

紐づくトイレで宿主の`wheelchair`・`access`・`fee`を見ない理由は、これらが施設の入口や入場条件を表すもので、トイレの状態ではないからである。`wheelchair=yes`の飲食店でもトイレは非対応、という食い違いが実データに多数ある。書かれていない値はnull・falseのままにし、推測で「対応」や「利用条件あり」を付けることはしない。

実行時には解決済みの値だけを使うので、生成物に単独か紐づくかの区別を持たせる必要はない。編集リンクもWheelMapが`toilets:wheelchair`を扱えるため、属性の出どころを残す必要はない。

### 生成物に名前を加えて版を上げる

`ToiletEntry`に`name: string | null`を加える。`name`タグが空または空白だけのときはnullとし、単独・紐づくのどちらも同じ規則で書く。`NearbyToilet`にも`name`を写し、表示とMCPのトイレ出力へ渡す。

生成物の内容の意味が変わり、`name`も増えるため、`TOILET_ARTIFACT_VERSION`を2へ上げる。旧版の生成物は既存の再利用条件で使われず、`prepare-data`が作り直す。DBやウェブの経路の形式は変えない。MCPのトイレ出力には`name`を加える。

### 名前は行の先頭に置き、読み上げ名にも含める

名前は状態バッジの前の行に置き、無いときは欄自体を作らない。編集リンクとGoogleマップのリンクの読み上げ名には、既存の距離と状態に加えて名前を含める。MCPの`toiletSchema`にも`name`を加え、ウェブと同じ情報を返す。

### 選択と警告の計算は変えない

距離場、300mの判定、多点探索、階段を避ける優先、同じ要素の重複排除は既存のまま使う。紐づくトイレも同じ距離場の種になるだけである。座標は宿主のnodeの座標、wayなら既存の代表点（構成ノードの平均）を使う。施設の中のトイレの位置ではなく宿主の位置までを測るが、これは既存のwayの代表点と同じ近似として扱う。

## Risks / Trade-offs

- 施設内のトイレまでの距離が実際とずれる → 距離は宿主までの道のりであることを既存の近似と同じ扱いにし、正確な屋内位置を示すとは書かない。
- 駅ノードと内部の`amenity=toilets`が別々の行に出る → 座標の近さで消すと別のトイレを潰すため、重複排除は同じ要素だけに限る。
- `toilets:access`が無い店のトイレが注意なしになる → OSMに書かれたことだけを表示し、施設種別から「利用条件あり」を推測しない。
- 候補が約27%増える → 多点探索の種が増えるだけで、地点ごとの探索は既存の距離場を読むだけなので、追加の実行時取得はない。
- 生成物の版を上げると、稼働中の環境でも初回にトイレ情報だけ作り直す → 既存のOSM抽出の取得物から作り直し、抽出の再取得は30日の条件を超えない限り走らない。

## Migration Plan

コードをデプロイし、起動時の準備で`toilets.json`を版2として作り直す。データベースの変更はない。ロールバックはコードを戻すだけで、残った版2の生成物は旧コードに再利用されず、必要なら同じ取得物から作り直される。
