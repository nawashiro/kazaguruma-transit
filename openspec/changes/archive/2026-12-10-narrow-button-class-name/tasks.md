# Tasks

## 1. 値の確定

- [x] 1.1 `Button` に渡されている `className` を洗い出し、プロダクションで使う値だけを残した union 型を定義する。検証: `npm run typecheck` が通り、洗い出した値と型が一致する

## 2. 実装とテスト

- [x] 2.1 実装のホワイトリストを union 型から導き、`test-custom-class` と未使用の値を除く。検証: `Button.test.tsx` が通り、任意の未対応値は typecheck で落ちる
- [x] 2.2 `Button.test.tsx` のカスタムクラスのケースを、union に含まれる値で検査するよう更新する

## 3. 検証

- [x] 3.1 `npm test`、`npm run typecheck`、`npm run lint` を実行し、すべて通ることを確認する
