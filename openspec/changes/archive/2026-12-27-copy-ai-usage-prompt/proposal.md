# Proposal

## Why

使い方ページの「AIから使う」の節は、MCPサーバーを追加するよう頼む文面だけを載せている。AIが自動で追加できなかったときの尋ね方や、チャットでどのMCPを使うかの指定方法までは案内しないため、利用者がその先で迷う。また、文面を選択してコピーする操作は手間がかかり、URLを欠いてコピーするおそれもある。ユーザーIDのコピーと同じく、ワンクリックでコピーできるようにする。

## What Changes

- 使い方ページの「AIから使う」の節の案内文を「次の文をコピーして、あなたが使っているAIに送ってください。その後はAIの指示に従ってください。」に変える。
- 同節のコードブロックの例文を、MCPサーバーの追加に加えて、自動でできなかったときの追加方法と、チャットで使うMCPの指示方法を尋ねる3行の文面に変える。
- 案内ページのフェンス付きコードブロックに、ワンクリックで原文全体をクリップボードへコピーするボタンを付ける。コピーした結果や失敗を支援技術へ伝え、選択によるコピーも引き続きできるようにする。
- 案内ページの本文に増える漢字の読みを読み辞書へ反映する。
- `content/guides/README.md` のコードブロックの説明に、コピーボタンが付くことを書く。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `guide-content`: コードブロックにコピー用のボタンを付ける要件を追加し、「AIから使う」の節の案内文と例文を差し替える。

## Impact

- コード: `content/guides/usage.md`、`content/guides/README.md`、`src/components/guide/GuideRender.tsx`（コピーボタンのクライアント部品を追加）、`src/lib/ruby/readings.generated.json`、案内のテスト（`src/components/guide/__tests__/GuideArticle.codeblock.test.tsx`、`src/lib/guide/__tests__/guide-markdown.test.ts`）。
- API、データベース、依存関係、デプロイ構成は変更しない。
