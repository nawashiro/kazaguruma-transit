# Design

## Context

See proposal.md — Why. 経路結果のトイレの節は`src/components/features/RouteSearchResults.tsx`が`RouteResultCommunity`の前で描いている。`RouteResultCommunity`は停留所のアドバイス、渡された子要素、PDFとカレンダーの出力操作、掲示板の順に並べ、子要素には現在`DestinationFacilitySection`と`OsmDestinationSection`が渡されている。

トイレの行は`src/components/features/NearbyToiletList.tsx`の`ToiletRow`が描き、場所詳細と経路結果で共有している。`NearbyToilet`は`element`（nodeまたはway）と`name`を持ち、OSMの要素ページのURLを作るには追加の取得は要らない。

## Goals / Non-Goals

**Goals:**

- 経路結果で、目的地の施設情報の直後にトイレの節を置く。
- トイレの行に常に名前行を置き、OSMの要素ページへのリンクにする。
- 場所詳細と経路結果のトイレの行を同じ部品で揃える。

**Non-Goals:**

- トイレの選択、生成物、MCPの出力、印刷地図を変えること。
- 施設情報、出力操作、掲示板の並びを変えること。
- OSMのページに埋め込む内容をこのアプリで持つこと。

## Decisions

### トイレの節は施設情報の直後に置く

`RouteSearchResults`で、`DestinationFacilitySection`／`OsmDestinationSection`と`RouteNearbyToiletSection`を同じく`RouteResultCommunity`の子要素にして、施設情報の後にトイレの節を続ける。これで既存の、アドバイス、施設情報、出力操作、掲示板という順は変えず、トイレの節だけが施設情報の直後に入る。

トイレの節を`RouteResultCommunity`の後ろへ置く案は、掲示板の下にまで下がり、「施設情報の下、出力操作と掲示板の前」に収まらないため採らない。トイレの節を別のコンポーネントへ渡す案は、並びの知識が分散するため採らない。施設情報が無い座標の目的地では、子要素がトイレの節だけになり、経路図の下、出力操作の前に収まる。経路がないときはトイレの節が空なので何も描かない。

### 名前行は常にリンクにする

`ToiletRow`の先頭に`name ?? "トイレ"`のリンクを置く。リンク先は`https://www.openstreetmap.org/{element.type}/{element.id}`とする。`NearbyToilet`の`element`はnodeかwayなので、この形で足り、生成物やAPIの変更は要らない。

リンクは新しいタブで開き、`rel="noopener noreferrer"`を付ける。読み上げ名は、見えない前置きに徒歩距離と車いす状態を含め、可視の文言（名前、無ければ「トイレ」）を含め、後ろに「OpenStreetMapを開きます」と新しいタブで開くことを付ける。これで名前の無い行が複数並んでも、距離と状態で区別できる。

既存の編集リンクの先頭とGoogleマップのリンクの読み上げ名は変えない。名前の行が常に一律のリンクになったので、名前の有無で並びや欄の有無を変える分岐を`ToiletRow`から消す。スタイルは既存のリンクと同じ`link`を使い、見出しと同じ太字を保つ。トイレの行に「トイレ」を出すことを禁じていた規則は、名前の無い行のリンク文言として「トイレ」を出す規則で置き換える。

## Risks / Trade-offs

- [名前の無いトイレが「トイレ」というリンクになり、見た目でどれか分かりにくい] → 読み上げ名に距離と状態を含め、各行のGoogleマップとOSMページのリンクで位置を確かめられるようにする。
- [経路結果のトイレの節はクライアントコンポーネントの中にサーバー描画の節を渡す形になる] → 施設情報と同じく子要素として渡すため、既存の描画境界を変えずに済む。
- [トイレの節を施設情報の直後に置くことで、出力操作より前に長い一覧が入る] → 依頼された順序に従い、出力操作と掲示板の前を保つ。経路図の各地点からは既存のフラグメントリンクで直接移動できる。

## Migration Plan

表示の変更だけで、生成物、データベース、APIの移行はない。デプロイ後は新しい並びとリンクがそのまま表示される。ロールバックはコードを戻すだけで済む。
