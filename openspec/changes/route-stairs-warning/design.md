# Design

## Context

徒歩ネットワークは`data/walk-network.json`の`nodes`と`edges`だけを持ち、OSMの`highway`タグはartifactに残らない。`scripts/lib/osm-walk-extract.ts`は`WALK_HIGHWAYS`で`steps`を受け入れるため、階段は徒歩ネットワークに含まれるが、階段であることは失われる。`walkLeg`は最寄りノードへのスナップ距離とノード間の最短距離だけを返し、経路が何を通ったかは折れ線からしか読めない。

実測（`data/.cache/JP-13-latest.osm.pbf`と現在のartifact）:

| 項目 | 値 |
| --- | --- |
| artifactのエッジ | 34,813本 |
| `highway=steps`のエッジ | 1,635本（道1,230本） |
| うち`conveying=yes`（動く歩道） | 79本 |
| うち`ramp:wheelchair=yes` | 2本 |
| 停留所までの徒歩区間（無作為な300地点のうち750m以内の226件）が階段を通る割合 | 12.8% |

artifactは2.07MB、gzipで約440KB。階段を1本のエッジあたり1つの真偽値で持つと、行が1,635行増えて約40KB増える。

結果ページの徒歩区間の表示は`IntegratedRouteDisplay.tsx`の`WalkLink`が1か所で担う。徒歩距離は`RouteResultData`から`RouteResultViewModel`、`IntegratedRouteDisplay`のpropsへ通っている。`WalkGraph`はプロセス内に1度だけ構築され、`searchFrom`と`searchFromMany`が同じ`relaxFromSources`を通る。

## Goals / Non-Goals

**Goals:**

- 階段の有無をartifactから読み、実行時にOSMを参照しない。
- 徒歩区間ごとに階段の有無を結果画面へ渡す。
- 同じ距離の経路があるときは階段を通らない方を選び、表示する距離を変えない。

**Non-Goals:**

- 階段を避けるための遠回り。距離が長くなる経路は採用しない。
- エスカレーターやエレベーターを階段の代替として案内する。`conveying=yes`を階段から外すだけにする。
- PDFの経路票への階段の表示。印刷物では徒歩区間の距離も地図も別の見せ方をしており、今回の要求にない。
- 坂道や段差の評価。#162の範囲とする。

## Decisions

### artifact v2に`steps`配列を足す

```json
{
  "version": 2,
  "nodes": [[...]],
  "edges": [[a, b]],
  "steps": [[a, b]]
}
```

`steps`は階段であるエッジの両端の組で、`edges`の部分集合にする。`edges`の行は変えない。エッジの行に`ステップの真偽値`を3列目として足す案は採らない。既存の34,813行すべてが差分になり、階段の追加が「全行の置換」として現れる。別配列なら、階段の付替えだけが差分になる。

読み込み時に`steps`が`edges`の部分集合でない場合と、`steps`の両端が`nodes`にない場合は形式不正として失敗させる。`WALK_NETWORK_VERSION`は2へ上げる。v1のartifactは読み込みに失敗し、`getWalkNetwork`が例外を投げて経路検索がエラーになる。黙って階段なしとして扱うと、警告が出ないまま階段を通る経路を案内する。

書き出し順は`edges`と同じ規則（`a`、`b`の昇順）とし、1行1要素にする。

### 階段エッジは`highway=steps`のwayが作ったエッジ

OSMのwayを走査する時点で、`highway=steps`かつ`conveying=yes`でないwayが作るエッジを集合へ記録する。同じ両端のエッジを階段のwayとほかのwayが共有するときは、階段として扱う。動く歩道の上を歩く階段（`conveying=yes`）は、歩行の負担が階段と違うため除外する。実測で79本ある。

`ramp:wheelchair=yes`は階段から外さない。実測で2本しかなく、階段の横にスロープがあることを示すタグであって、そのエッジ自体が車いすで通れることを保証しない。

最大の連結成分へ絞った後、残ったエッジに含まれる階段だけを`steps`へ書く。連結成分の判定は今までどおり`edges`で行う。

### グラフは有向エッジごとに階段フラグを持つ

`buildWalkGraph`は`targets`と同じ長さの`Uint8Array`の`steps`を作る。両方向の有向エッジに同じ値を入れる。階段かどうかをエッジの両端のIDから引く案は採らない。探索の内側で毎回`Set`を引くことになり、ダイクストラの内側ループに文字列か数値のハッシュ参照が入る。

### 探索は距離と階段の本数で順序を付け、距離は別に持つ

`relaxFromSources`の各緩和で、比較に使う費用を`距離 + 階段ペナルティ × 階段フラグ`にする。`STEPS_PENALTY_KM`は1e-6（1mm）とする。表示に使う距離は別の配列`distanceKm`へ実際のエッジ長の和として同時に更新する。費用で経路を選び、距離で表示する。

階段の本数を第2キーにした辞書式の比較も同じ結果になる。費用に足す案を採るのは、ヒープの比較関数を1つの数値のまま保てるためである。

ペナルティを足した費用を表示へ流用する案は採らない。1,600本の階段を通る経路では1.6mの差が出て、表示する距離が実際の歩行距離と食い違う。

`WalkSearchResult`は`distances`（実際の距離）、`previous`、`stepsOnPath`（各ノードまでの最良路が階段を通るか）を持つ。`stepsOnPath`は緩和のたびに`stepsOnPath[node] || 階段フラグ`で伝播させる。経路を復元しない`path: false`の呼び出しでも階段の有無を読めるようにするため、折れ線から数え直さない。

`limitKm`の打ち切りは実際の距離で行う。ペナルティで遠い経路が切られるのを避ける。

`searchFromMany`も同じ費用を使う。停留所までの距離が同じで階段の有無だけが違うとき、階段を通らない停留所が選ばれる。距離の値は実際の距離のまま返す。

### `walkLeg`は`containsSteps`を返す

```ts
export interface WalkRoute {
  distanceKm: number;
  path: LngLat[];
  containsSteps: boolean;
}
```

両端が同じノードに接続するときは`false`にする。接続区間と階段の有無は関係しない。`PreparedWalk`は探索結果ごと`stepsOnPath`を持つため、`walkLeg`は到着ノードの値を読むだけでよい。

### 結果画面へは徒歩距離と同じ経路で渡す

`RouteSearchOutcome`、`RouteResultData`、`RouteResultViewModel`に、`originWalkHasSteps`と`destinationWalkHasSteps`を追加する。`originWalkMeters`と同じ場所へ置き、`undefined`のときは「階段の情報がない」として扱う。

`Journey`には持たせない。`Journey`の`originWalkPath`はPDFが折れ線を必要とするため乗せているが、階段の有無は結果画面だけが使う。`originWalkMeters`と同じ1か所に置けば、2つの値が食い違う余地が残らない。

`IntegratedRouteDisplay`の`WalkLink`は`walkMeters`に加えて`containsSteps`を受け取る。距離と「バス停から遠い」を1行にまとめ、`badge badge-warning`の`階段あり`はその次の行に置く。1行に3つの要素を並べると、狭い画面でどれが距離の注記か読み取りにくい。階段は遠さとは別の障害なので、行を分けて読ませる。リンク、距離の行、階段の行は`flex-col`と`gap-2`で縦に積み、行の間を空ける。バッジは文字を含むため、色だけで伝えない。距離を求めた区間だけが距離の行を持ち、階段の警告は距離がなくても出る。

PDFは`walkPaths`だけを受け取る今の契約を変えない。

## Risks / Trade-offs

- [v1 artifactを読む古いartifactと新しいコードの組み合わせで経路検索が止まる] → artifactとコードを同じcommitで更新する。`getWalkNetwork`は例外を投げ、`docs/how-to/update-walk-network.md`に再生成手順を書く。
- [階段エッジの誤り] → 共有エッジは階段として扱うため、階段と並走する歩道が1本でも階段になると警告が増える。実測の1,635本はOSMのタグ付けに従う。誤りはartifactの差分としてレビューできる。
- [同距離の判定にペナルティ1mmが効く範囲が広すぎる] → 1mmは表示の丸め（メートル整数）より小さく、表示距離は変わらない。階段を避けるために実際の距離が最大1mm×階段本数だけ伸びる。
- [エスカレーターを階段から外す判断] → `conveying=yes`は79本。歩いて登る階段と動く歩道を同じ警告で扱うと、動く歩道だけの経路にも警告が出る。
- [探索の費用が増える] → ノードごとに8バイトの配列を1本増やす。28,218ノードで226KB、構築は1回だけ。

## Migration Plan

1. artifactの形式と抽出を変え、v2として書き出す。
2. `npm run update-walk-network`で`data/walk-network.json`を再生成し、`steps`が1,635本前後になることを確認する。
3. 画面と結果の受け渡しを変える。
4. ロールバックはコードとartifactを同じcommitへ戻す。v1のartifactだけを戻すと経路検索が失敗する。
