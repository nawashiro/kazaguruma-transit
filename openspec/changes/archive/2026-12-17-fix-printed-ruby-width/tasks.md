# Tasks

## 1. 失敗するテストを追加する

- [x] 1.1 `src/lib/pdf/__tests__/line-break.test.ts`に、組版単位の幅で折り返すテストと、ルビを持つ単位を分割しないテストを追加し、`DATA_STATE_DIR=.jest/state NODE_ENV=test npx jest --selectProjects unit src/lib/pdf/__tests__/line-break.test.ts`が失敗することを確認する。
- [x] 1.2 `src/lib/pdf/__tests__/typography.test.ts`に、`乗車 麹町出張所`のルビと親文字のx範囲が重ならず、読みの全幅が送りに含まれるテストを追加し、同ファイルのテストが失敗することを確認する。
- [x] 1.3 `src/lib/pdf/__tests__/typography.test.ts`に、段落の折り返しと高さがルビの幅で変わるテスト、警告の枠の幅がルビを含むテストを追加し、失敗することを確認する。
- [x] 1.4 `src/lib/pdf/__tests__/route-sheet.test.ts`に、`千代田区営東松下町住宅`を含む紙面でルビ同士が重ならず、文字とルビが左右の余白の内側に収まるテストを追加し、失敗することを確認する。

## 2. 折り返しを組版単位へ変える

- [x] 2.1 `src/lib/pdf/line-break.ts`に、`text`と`width`を持つ単位の並びで折り返す処理を実装し、既存の禁則・空白・改行のテストと1.1のテストが通ることを確認する。
- [x] 2.2 既存の`breakLines`呼び出しを単位の並びへ置き換え、`npm run typecheck`が通ることを確認する。

## 3. ルビの全幅を送りに含める

- [x] 3.1 `src/lib/pdf/typography.ts`に、辞書区間から組版単位を作る処理（親文字幅・ルビ幅・余りの配分）を実装し、1.2のテストが通ることを確認する。
- [x] 3.2 段落の折り返し・高さ・描画を単位で行い、1.3の折り返しと高さのテストが通ることを確認する。
- [x] 3.3 警告の枠の幅を単位の合計で測り、1.3の枠のテストが通ることを確認する。

## 4. 紙面の統合を確かめる

- [x] 4.1 `src/lib/pdf/__tests__/route-sheet.test.ts`の1.4のテストが通り、経路紙面の文字とルビが余白の内側に収まることを確認する。
- [x] 4.2 `src/lib/pdf/__tests__/location-sheet.test.ts`に同じ重なりと余白の確認を追加し、場所紙面が1ページのまま地図の下限を保つことを確認する。
- [x] 4.3 既存の段落・禁則・メモ配分・見出しのテストを実行し、意図した折り返しの変化以外に差分がないことを確認する。

## 5. 全体の検証

- [x] 5.1 `npm run typecheck`が通ることを確認する。
- [x] 5.2 `npm run lint`が通ることを確認する。
- [x] 5.3 `DATA_STATE_DIR=.jest/state NODE_ENV=test npx jest --selectProjects unit --selectProjects server`が通ることを確認する。
- [x] 5.4 `openspec validate fix-printed-ruby-width --strict`が通ることを確認する。

## Workflow follow-up

- レビュー要件を満たしたあと、この変更をアーカイブする。
