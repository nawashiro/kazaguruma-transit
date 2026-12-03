# Design

## Context

場所詳細はビルドartifactだけを読む同期のサーバーコンポーネントで、`dynamic = "force-dynamic"`、`dynamicParams = false`で動く。検査は`await LocationDetailPage(...)`の返り値を`render()`へ渡すため、非同期の子コンポーネントを要素木へ置けない。子は必ず解決済みの値を受け取る同期コンポーネントにする。

最寄り停留所の算出に使えるものは既にある。

| 用途 | 既存の部品 |
|---|---|
| 停留所一覧 | `prisma.stop.findMany`（`id`・`name`・`lat`・`lon`） |
| 施設から停留所までの徒歩距離 | `WalkAccessIndex.measure(lat, lng)`（`getWalkAccessIndex`でキャッシュ） |
| 停留所から施設までの道のりと折れ線 | `walkLeg(graph, prepareWalkSearch(graph, stop), facility, { path: true })` |
| 遠さの判定 | `walkAccessLevel`・`WALK_WARNING_LABEL`・`hasWalkWarning` |
| 階段・坂の文言 | `STEPS_WARNING`・`SLOPE_WARNING` |
| 地図リンク | `generateGoogleMapDirectionLink` |
| 紙面の地図 | `drawPrintMap`・`mapViewport`・`mapPixelSize`・`renderPrintMap` |
| 紙面の文字組み | `paragraph`・`paragraphHeight`・`drawWarning`・`rubySegments`（`route-sheet.ts`の非公開関数） |

`location-catalog`の「実行時の外部取得をしない」は外部の取得元への要求を禁じる規定である。サーバー内のSQLiteと徒歩ネットワークの読み込みは外部取得ではない。旧要件の文言はartifactだけを読む形になっていたため、変更の差分でこの区別を明記する。

## Goals / Non-Goals

**Goals:**

- 場所詳細に、最寄り停留所・徒歩距離・道のりの障害・Googleマップの徒歩経路を、結果ページと同じ表記で出す。
- 同じ値を、A4縦1枚の紙面としてダウンロードさせる。
- 紙面の組版を、経路検索結果のPDFと同じ書体・同じ折り返し・同じ警告の枠で組む。

**Non-Goals:**

- 経路検索結果のPDF（2ページ、行程とメモ入り）を変えること。
- 徒歩時間を紙面へ出すこと。結果ページも徒歩時間は表示していない。
- 場所一覧カードや経路検索フォームにバス停を出すこと。
- 複数のバス停の候補や乗換の検討。`stop-candidate-selection`の候補選びは経路検索の責務のままとする。

## Decisions

### 1. 最寄り停留所の算出は表示のたびにサーバーで行う

`src/lib/location/location-access.ts`に`loadLocationAccess(location)`を置く。手順は次のとおり。

1. `prisma.stop.findMany`で全停留所を読む。
2. `getWalkAccessIndex`で距離場を作り、`measure(location.lat, location.lng)`で徒歩距離が最も短い停留所を1件選ぶ。
3. `walkAccessLevel(access.meters) === "tooFar"`（750m超）なら`null`を返す。
4. 選んだ停留所から`walkLeg`で施設までの道のりを取り、`containsSteps`・`containsSteepSlope`・折れ線を読む。
5. 距離・障害・折れ線・両地点の座標・停留所名を返す。

artifactへ最寄り停留所を持たせない理由は、`location-catalog`がビルドでの停留所の取得と距離計算を禁じているため。目録の更新（`update-destinations`）も候補の絞り込みまでで、停留所の識別子を持たない。

`measure`は階段と坂を返さないため、選んだ1件だけ`walkLeg`を通す。世界全体のダイクストラは1回（`WalkAccessIndex`は停留所集合が同じ間キャッシュされる）、停留所からの探索は1回で、毎回の表示でも数ミリ秒から数十ミリ秒に収まる。SQLiteの読みは`/api/geocode`の徒歩距離の測定と同じ形にし、失敗時は`null`を返して欄を隠す。欄を隠すだけで、基本情報と車いす情報は出す。

代替案として、場所詳細を`generateStaticParams`で静的に書き出す案を捨てた。ページは`force-dynamic`で、停留所データは起動後に更新されうる。ビルド時に停留所のIDを焼き込むと、停留所の改廃で紙面と画面が古い停留所を指す。

### 2. 紙面の文字組みを`typography.ts`へ移す

`route-sheet.ts`の文字組みの関数（`runsFor`・`widthFunction`・`textWidth`・`drawInlineLine`・`paragraph`・`paragraphHeight`・警告の枠の寸法と描画）は、紙面の横幅を引数で受け取る形に整えて`src/lib/pdf/typography.ts`へ移す。警告の描画は現在`BODY_X`と`BODY_WIDTH`を直に読んでいるため、`x`と`width`を受け取る引数を足し、`route-sheet.ts`は今の値を渡す。

`route-sheet.ts`の呼び出しは値をそのまま渡すので、2ページの紙面の組版結果は変わらない。`location-sheet.ts`は同じ関数を紙面の本文幅（`SHEET_WIDTH - SHEET_MARGIN * 2`）で使う。

二重実装を避けた理由は憲章のKISSにある。折り返しの禁則、ルビの帯、警告の枠の寸法を写すと、片方だけを直したときに紙面の体裁が黙って食い違う。

### 3. 紙面の版面

```
A4縦 595.28 × 841.89pt ／ 余白 24pt
+------------------------------------------------+
| [pin] 千代田区役所                              |  見出し 20pt（施設名）
| 最寄りのバス停  [bus] 区役所前                  |  本文 14pt
| 徒歩距離 [バス停から遠い] 640m                  |
| 道のり [階段] この道には1つの階段があります。     |
| [bus] 区役所前 から [pin] 千代田区役所           |  地図の見出し
|                                                |
|                地図（残りの高さ）                |
|                                                |
| © OpenStreetMap contributors · ODbL-1.0        |  帰属
+------------------------------------------------+
```

- 地図の高さは`SHEET_HEIGHT - SHEET_MARGIN * 2`から、見出し・本文・地図の見出し・帰属の実高と行間を引いた残りにする。`route-sheet.ts`の`planMapPage`と同じ求め方にする。
- 地図の画素寸法は`mapPixelSize`で枠の縦横比に合わせる。地点は停留所、施設、折れ線の全点を渡し、`mapViewport`で全部を含む範囲にする。
- マーカーは停留所をバス、施設を地点の印にする。`drawMarkerGlyph`・`markerGlyphSvg`の既存の図形を使う。
- 帰属は`PRINT_MAP_ATTRIBUTION`をそのまま置く。
- 網掛けの濃さ、線の太さ、マーカーの寸法は`renderPrintMap`の既定のままにする。紙面の色相は持たない。

### 4. 紙面の要求と検証

要求の型は`src/lib/pdf/location-access-request.ts`に置く。

```
{
  facilityName: string
  stopName: string
  walkMeters: number
  hasSteps: boolean
  hasSteepSlope: boolean
  stop: { lat: number; lon: number }
  facility: { lat: number; lng: number }
  path?: Array<[number, number]>
}
```

`parseLocationAccessSheetRequest(value)`は、名前が空でない文字列、距離が0以上の有限数、座標が有限数、折れ線が有限数の組の配列であることを検証する。違反は`{ status: "invalid"; message }`を返し、APIは400で返す。

`/api/pdf/location-access`は`/api/pdf/generate`と同じ骨格にする。`appRouterRateLimitMiddleware`、`createTileFetcher`と`resolvePrintTileDirectory`、`resolvePrintFontDirectory`、`PRINT_MAP_TIMEOUT_MS`。地図の失敗と時間切れはPDFを返さず、生成できなかった旨の日本語のエラーを500で返す。

### 5. 画面の欄

`LocationAccessSection`は同期のサーバーコンポーネントで、`loadLocationAccess`が返した1件を`access`として受け取る。行は基本情報と同じ`dl.list`と`div.list-row`で組む。

| dt | dd |
|---|---|
| バス停 | 停留所名 |
| 徒歩距離 | `WalkWarning`（警告時）と`WalkDistance` |
| 道のり | `StepsWarning`・`SlopeWarning`、どちらもなければ「階段も勾配8%を超える坂もありません。」 |
| 徒歩経路 | 「徒歩で移動（Googleマップ）」のリンクと`sr-only`の新しいタブの案内、`LocationAccessSheetExport` |

`LocationAccessSheetExport`は`"use client"`のボタンで、要求の本文を組み立てて`fetch("/api/pdf/location-access")`を呼び、`Blob`をダウンロードさせる。`RoutePdfExport`と同じく、失敗時は`alert-error`で欄の中に文言を出す。`track("result_action", { action: "location" })`を開始時に送る。

`Button`の`className`は既知の値だけを通す実装なので、`className`は渡さず`secondary`を使う。44pxの操作領域と16pxの文字は`Button`が持つ。

### 6. ページの組み立て

```tsx
const access = await loadLocationAccess(result.location);
...
<BasicInfoSection location={result.location} />
{access !== null && <LocationAccessSection access={access} />}
<div className="mt-4"><DestinationLink location={result.location} /></div>
```

`loadLocationAccess`は`server-only`を読み、`prisma`は関数の中で`await import`する。単体検査では`@/lib/location/location-access`をモックすれば、SQLiteを持たない環境でもページを描ける。

### 7. 見出しと固定の文言のルビ

`RUBY_READINGS`へ`最寄り`（もより）、`印刷`（いんさつ）、`障害`（しょうがい）、`経路`（けいろ）を足す。施設名と停留所名は情報源の表記のまま置き、読みを推測しない。これは`printed-route-sheet`の「地名、停留所名、路線名には読みを添えてはならない」と同じ規則である。

## Risks / Trade-offs

- 場所詳細を開くたびにSQLiteと徒歩ネットワークを読む。徒歩ネットワークはプロセスで1度だけ読み、停留所の距離場も停留所集合が同じ間は使い回す。停留所の更新で距離場の署名が変わったときだけ作り直す。
- 停留所データを読めない環境では欄が出ない。紙面のボタンも出ない。これは`/api/geocode`の徒歩距離の扱いと同じで、施設の表示を止めない。
- `typography.ts`への移動で`route-sheet.ts`の組版が変わりうる。既存の`route-sheet.test.ts`が版面・時刻の位置・警告の枠を検査しているので、移動の前後で同じ結果になることをその検査で確かめる。
- 紙面は1枚に地図1枚だけを持つ。出発地から乗車停留所までの徒歩経路は紙面に載せない。施設へ来る人に要るのは降車後の道だからである。

## Migration Plan

- なし。既存のページ、既存のPDF、既存の検索は変えない。
- `location-catalog`の変更は要件の言い換えだけで、artifactの形を変えない。
