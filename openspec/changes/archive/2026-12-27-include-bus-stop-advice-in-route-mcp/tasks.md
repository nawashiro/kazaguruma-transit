# Tasks

## 1. 出力契約と写し

- [x] 1.1 `src/lib/mcp/schemas.ts`の`routeOutputSchema`に、経路があるときの任意項目として`stopAdvice`（`get_bus_stop_advice`の出力と同じ`url`、`fetchedAt`、`relays`、`complete`、`reason?`、`advice[{ stop, content, evaluationStats, url }]`）を追加する。`src/lib/mcp/__tests__/route-output.test.ts`に、`stopAdvice`あり・なしの両方で`routeOutputSchema.safeParse`が通るテストを足して確かめる。
- [x] 1.2 `src/lib/mcp/route-output.ts`の`mapRouteResultToOutput`に`stopAdvice`入力を足し、`stopAdvice`があるときだけ出力に写す。経路なし（`type: "none"`）のときは`stopAdvice`を写さない。`route-output.test.ts`に、アドバイス付きの入力が同じ形で出力に写ることと、経路なしでは付かないことを足して確かめる。

## 2. 経路検索でアドバイスを取得する

- [x] 2.1 `route-output.ts`に、乗車・乗換・降車の停留所名を重複なく集める`stopsOf`を公開し、`src/lib/mcp/tools/pdf.ts`の同名の関数をそれに置き換える。PDFの既存テスト（`src/lib/mcp/__tests__/pdf-tools.test.ts`）と経路ツールのテストが通ることで確かめる。
- [x] 2.2 `src/lib/mcp/tools/route.ts`の`runSearchRoute`に、`getBusStopAdvice`を返す取得関数を第2引数で受け取る形にし、経路があるときだけ停留所名を渡して呼び、その結果を`mapRouteResultToOutput`へ渡す。経路なしでは呼ばない。取得関数が例外を投げたときは`stopAdvice`を省いて経路の結果を返す。`src/lib/mcp/__tests__/route-tool.test.ts`に、経路ありで停留所名が渡ること、経路なしで呼ばれないこと、例外時も経路が返ることのテストを先に書いて落ちることを確かめ、実装して通す。
- [x] 2.3 `src/lib/mcp/tools.ts`の`search_route`登録で、`runSearchRoute`に`discussionTools.getBusStopAdvice`を渡す。`npm run typecheck`と`src/lib/mcp/__tests__/tool-registration.test.ts`が通ることで確かめる。
- [x] 2.4 同じ停留所を`search_route`のあとに`get_bus_stop_advice`で求めると、`getBusStopAdvice`の既存キャッシュから同じ内容が返ることを、`src/lib/mcp/__tests__/route-tool.test.ts`または`discussion-tools.test.ts`のテストで確かめる（`createDiscussionTools`の取得回数が1回のままであること）。

## 3. 説明文と参照文書

- [x] 3.1 `src/lib/mcp/tools.ts`の`search_route`の説明に、結果に経路上の停留所のコミュニティによるアドバイスを含むことを書き、`get_bus_stop_advice`の説明を、経路に含まれない停留所など任意の停留所を個別に調べるツールであることが分かる文に改める。`src/lib/mcp/__tests__/tool-registration.test.ts`に説明文の内容を確かめるテストを足して通す。
- [x] 3.2 `docs/reference/mcp.md`のツール一覧と経路検索の説明を、経路検索の結果に`stopAdvice`が含まれること、その形とキャッシュの扱い、任意の停留所は`get_bus_stop_advice`で調べることに合わせて更新する。文書の表記が実装の出力項目名と一致していることを読み返して確かめる。

## 4. 変更全体の確認

- [x] 4.1 `npm run lint`、`npm run typecheck`、`npm run build`、`npm run test:unit`が通り、起動したサーバーの`/mcp`へ`search_route`を送り、`stopAdvice`が返ることと2回目がキャッシュから返ることをcurlで確かめる。
