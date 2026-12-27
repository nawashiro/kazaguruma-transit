# Proposal

## Why

AIがMCPの`search_route`で経路を調べると、結果に停留所のコミュニティによるアドバイスが含まれない。ウェブ版の結果ページは経路の直下に乗車・乗換・降車の停留所のアドバイスを自動で表示するが、MCPでは別の`get_bus_stop_advice`ツールを呼ばなければ得られず、エージェントは経路の返答にアドバイスを添えないことが多い。また、`mcp-server`の仕様は経路検索の結果にウェブ版と同じ情報を含むと定めているが、アドバイスが抜けている。

## What Changes

- `search_route`の結果に、経路上の停留所（乗車・乗換・降車）のコミュニティによるアドバイスを`stopAdvice`として含める。ウェブ版と同じく停留所ごとに評価の高い承認済みの投稿1件を選び、取得時刻、取得元リレー、全体を取得できたか、部分取得または取得失敗の理由、意見交換のURLを含める。
- 経路がないときはアドバイスを取得しない。
- アドバイスの取得が遅れたり失敗したりしても、経路検索の結果自体は返す。
- `search_route`と`get_bus_stop_advice`のツール説明を、経路検索の結果にアドバイスが含まれることと、任意の停留所を個別に調べるときは`get_bus_stop_advice`を使うことに合わせる。
- `docs/reference/mcp.md`に、経路検索の結果に含まれるアドバイスと、停留所を個別に調べる場合の違いを書く。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `mcp-server`: 経路検索の結果に停留所のアドバイスを含める要件を追加する。

## Impact

- コード: `src/lib/mcp/schemas.ts`、`src/lib/mcp/route-output.ts`、`src/lib/mcp/tools/route.ts`、`src/lib/mcp/tools.ts`、`src/lib/mcp/__tests__/route-output.test.ts`、`src/lib/mcp/__tests__/route-tool.test.ts`、`docs/reference/mcp.md`。
- 公開するMCPの`search_route`の出力に`stopAdvice`が増える。既存の項目、HTTP API、画面、データベース、依存関係、デプロイ構成は変更しない。
