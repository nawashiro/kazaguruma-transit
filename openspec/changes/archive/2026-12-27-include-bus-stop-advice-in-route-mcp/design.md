# Design

## Context

ウェブ版の結果ページは、経路の直下に`BusStopMemo`で乗車・乗換・降車の停留所のアドバイスを自動で取得して表示し、`RouteResultMemo`から引き継いだ同じ内容を経路PDFにも渡している。経路上の停留所名を集める規則は`RouteResultCommunity`の`collectBusStops`、PDF用の取得は`RouteResultMemo`の`getBusStopMemoData`と`BusStopMemo`にある。

MCP側には既に`createDiscussionTools`（`src/lib/mcp/tools/discussions.ts`）があり、`getBusStopAdvice({ stops })`が停留所名の組をキーに5分のメモリキャッシュ（`adviceCache`）へ載せ、取得時刻、取得元リレー、全体取得か、理由、`url`と`advice[]`を返す。経路PDFの`generate_route_pdf`は`getBusStopMemo(stops)`で同じキャッシュから停留所ごとの上位投稿を読んでいる。取得の待ち上限は既存設定の`hardTimeoutMs`（5秒）で、キャッシュがない初回の呼び出しだけ最大その時間待つ。

## Goals / Non-Goals

**Goals:**

- `search_route`の1回の呼び出しで、経路上の停留所のアドバイスと取得状況を返す。
- ウェブ版・PDFと同じ選び方と取得元（既存の`getBusStopAdvice`と`adviceCache`）を使い、二重実装と二重取得を持たない。
- アドバイス取得の失敗や遅延で経路検索そのものを失敗させない。

**Non-Goals:**

- `get_bus_stop_advice`ツールの削除や仕様の変更（経路に含まれない停留所を個別に調べる用途として残す）。
- 停留所名の部分一致・別名解決・表記ゆれの吸収。
- 投稿や評価の書き込み、キャッシュの永続化やTTLの変更。
- ウェブ版の結果ページやPDFの挙動の変更。

## Decisions

### 経路検索の結果に`stopAdvice`を足し、`getBusStopAdvice`の出力をそのまま写す

`routeOutputSchema`に`stopAdvice`を追加する。形は`get_bus_stop_advice`の出力（`url`、`fetchedAt`、`relays`、`complete`、`reason?`、`advice[{ stop, content, evaluationStats, url }]`）と同じにして、同じ停留所を別ツールで引いたときと同じ内容・同じ構造で読めるようにする。経路がない（`type: "none"`）ときは`stopAdvice`を付けない。

既存の`routeOutputSchema`の項目は省略可能なものを含めて変えない。`stopAdvice`は経路があるときの任意の項目とし、`generate_route_pdf`など他の出力には影響させない。

代替案として、`getBusStopAdvice`を呼ぶよう`search_route`の説明文に書くだけにする案と、`get_bus_stop_advice`の結果を`search_route`の呼び出し側に連結させる案を検討した。前者はAIが呼び忘れる問題が残り、後者はMCPのクライアント実装に依存する。1回の結果に含めるのが最も確実である。

### `runSearchRoute`に取得関数を注入し、`mapRouteResultToOutput`は純粋な写しに保つ

`runSearchRoute`は第2引数で`getBusStopAdvice: (args: { stops: string[] }) => Promise<BusStopAdviceOutput>`を受け取る。`src/lib/mcp/tools.ts`の`search_route`登録で`(args) => discussionTools.getBusStopAdvice(args)`を渡す。テストはモックを注入する。

`mapRouteResultToOutput`の入力に`stopAdvice?: BusStopAdviceOutput`を足し、スキーマに従って写す。取得は`runSearchRoute`の責務、写しは`mapRouteResultToOutput`の責務に分け、既存の`route-output.test.ts`と同じやり方で写しを検証できるようにする。

`getBusStopAdvice`は`stops`が空なら例外を投げるため、停留所名を集めた結果が空のときは呼ばない。経路があるときは乗車・乗換・降車の停留所名を重複なく並べて渡す。停留所名の集め方はPDFの`stopsOf`と同じ規則（`originStop`、各ルートの`transfers[].transferStop`、`destinationStop`を空文字を除いて重複排除）を使う。`stopsOf`を`route-output.ts`へ移し、`pdf.ts`と共有する。

### 経路がないときは取得せず、取得の失敗や遅延は経路の結果を残す

`search_route`は`result.routeInfo.type === "none"`のとき周辺トイレと同じくアドバイスも取得しない。取得が不要な経路なしの応答を遅くしないため。

`getBusStopAdvice`はリレーの失敗・タイムアウトを内部で吸収して`complete: false`と`reason`を返す。待ち上限も既存の`waitCapMs`（`hardTimeoutMs`、5秒）のままにし、遅いリレーを待ち続けない。`runSearchRoute`は念のため注入関数の例外を捕捉し、例外時は`stopAdvice`を省いて経路検索の結果だけを返す（既存の`getBusStopMemo`の呼び出しが失敗を握りつぶすのと同じ考え方）。意見交換機能が無効な設定では`getBusStopAdvice`が空のアドバイスと理由を返すので、それをそのまま`stopAdvice`に載せる。

代替案として、アドバイス取得をバックグラウンドにして経路だけ先に返す案を検討した。MCPはステートレスで後から結果を継ぎ足す仕組みを持たないため、採用しない。

### キャッシュは既存の`adviceCache`を共有する

`getBusStopAdvice`と`getBusStopMemo`は同じ停留所名の組のキーで同じ`adviceCache`を使う。`search_route`で取得したアドバイスは、同じ停留所の`get_bus_stop_advice`や`generate_route_pdf`から期限内（5分）キャッシュで読める。取得回数と遅延を増やさない。

### ツール説明と参照文書を実際の振る舞いに合わせる

`search_route`の説明に、結果に経路上の停留所のコミュニティによるアドバイスを含むことを書く。`get_bus_stop_advice`の説明には、経路に含まれない停留所など任意の停留所を個別に調べるツールであることを書く。`docs/reference/mcp.md`のツール一覧と説明にも同じことを書く。

## Risks / Trade-offs

- [初回の`search_route`がアドバイス取得の待ち上限（最大5秒）だけ遅れる] → 既存キャッシュと既存の待ち上限をそのまま使う。2回目以降とPDF生成はキャッシュから即答になる。
- [停留所名の完全一致が必要なため、経路の停留所名とアドバイスのタグが違うと0件になる] → ウェブ版とPDFも同じ`busStopTag`完全一致で選んでいるため、挙動は既存と揃う。表記ゆれの吸収は別の変更に回す。
- [経路検索の結果が大きくなる] → 停留所ごとに上位1件の本文だけで、停留所は通常3件以内なので増え方は小さい。
- [`getBusStopAdvice`が例外を投げたときに`stopAdvice`がない理由をエージェントが知れない] → 通常の失敗は内部で理由付きの結果になる。例外時は経路の返答を優先し、無理に理由を組み立てない。
- [既存の`search_route`の呼び出し側で`runSearchRoute`を1引数で呼んでいると型エラーになる] → テストと`tools.ts`の呼び出しを第2引数付きに更新する。公開しているMCPの入力は変わらない。

## Migration Plan

- コードと文書を`dev`で変更し、テスト・リント・型検査・ビルドを通してから通常のリリース手順で反映する。
- 公開するMCPの`search_route`の出力に`stopAdvice`が増えるが、入力と既存項目は変わらないためクライアントの変更は要らない。
- ロールバックは`stopAdvice`の追加と説明文の変更を戻すだけで、他のツールと画面には影響しない。
