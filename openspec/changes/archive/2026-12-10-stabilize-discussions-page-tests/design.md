# Design

## Context

ページは同期のクライアントコンポーネントで、先頭で `useDiscussionManagement()` を呼ぶ。スイートは provider を `jest.mock("../../../components/discussion/DiscussionManagementProvider", ..., { virtual: true })` で差し替え、ページは `@/components/discussion/DiscussionManagementProvider` から import する。

失敗時の症状は、モックの呼び出し回数が0で、ページが実 provider の初期状態（`loading`）を描いていること。つまり**モックではなく実モジュールが読まれている**。

## Goals / Non-Goals

**Goals:**

- 実モジュールが読まれる条件をなくす。
- 同じ実行条件で繰り返しても落ちないことを確認する。

**Non-Goals:**

- ページや provider の実装変更。
- 他のスイートのモック整理。

## Decisions

まず仮説を二つに分ける。

1. モックの解決パスが import と一致せず、実モジュールが読まれる。`virtual: true` と相対パスの組み合わせが、エイリアス経由の import と別のキーになる可能性がある。
2. 非同期的な待ちが足りない。ただし同期コンポーネントでモック呼び出しが0という症状は、待ちでは説明しにくい。

順序は、1を先に潰す。モックの指定をページの import と同じ `@/components/discussion/DiscussionManagementProvider` に変え、`virtual` を外す。これで解決キーが一致する。

再現確認は、同じスイートを20回連続で実行し、`--runInBand` でも5回、さらに `BUILD_ID` を消して再ビルドを挟んだ `npm test` を3回。落ちなければ1が原因だったと判断する。

2が残る場合は、同期的な `getByText` を `await screen.findByText` に置き換え、明示的な待ちにする。`waitFor` の既定1秒は延ばさない。延ばすのは原因を隠すだけになる。

## Risks / Trade-offs

- モックの指定を変えると、他のテストが同じモックを前提にしている場合に影響する。対象はこのスイート内の1ファイルに閉じる。
- 再現条件が完全には分かっていないため、修正後に落ちないことの保証は「繰り返し実行で観測されない」に留まる。
