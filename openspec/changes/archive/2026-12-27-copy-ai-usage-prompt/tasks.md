# Tasks

## 1. 案内文と例文の差し替え

- [x] 1.1 `content/guides/usage.md`の「AIから使う」の節の案内文を「次の文をコピーして、あなたが使っているAIに送ってください。その後はAIの指示に従ってください。」に変え、コードブロックの例文を、MCPサーバーの追加、自動でできなかったときの追加方法、チャットで使うときのMCPの指示方法を尋ねる3行の文面に変える。活用して辞書に一致しない語と1文字の語にはルビの記法を振る。`src/lib/guide/__tests__/guide-markdown.test.ts`に案内文と3行の例文を確かめるテストを書いてREDを確認した後に変更し、`npm run test:unit -- src/lib/guide/__tests__/guide-markdown.test.ts`が通ることを確かめる。
- [x] 1.2 `content/guides/README.md`のコードブロックの説明に、コードブロックに原文全体をコピーするボタンが付き、文字を選択してもコピーできることを追記し、記述が`GuideArticle`の実際の表示と一致することを確かめる。

## 2. コードブロックのコピー操作

- [x] 2.1 `src/components/guide/__tests__/GuideArticle.codeblock.test.tsx`に、コードブロックに「文面をコピー」の読み上げ名と44px以上の操作領域を持つボタンがあること、ボタンを押すと改行を含む原文全体が`navigator.clipboard.writeText`に渡ること、成功後は読み上げ名が「コピーしました」に変わり`role="status"`の通知が出ること、書き込みが失敗すると「コピーできませんでした」が通知されること、規定時間後に読み上げ名と通知が元へ戻ること、コードブロックの文字が選択可能なままであることを先に書き、REDを確認する。既存の「コピー用のボタンを付けず」のテストは新しい契約に合わせて置き換える。
- [x] 2.2 `src/components/guide/CopyableCodeBlock.tsx`をクライアント部品として追加し、`src/components/guide/GuideRender.tsx`の`code`の分岐から描く。`<pre><code>`のクラスと構造は保ち、ボタンはコードブロック右上に重ね、`role="status"`の通知はコードブロックの外に置く。タイマーは部品の破棄時に解除する。追加後に`npm run test:unit -- src/components/guide/__tests__/GuideArticle.codeblock.test.tsx`が通ることを確かめる。

## 3. 読み辞書と統合確認

- [x] 3.1 `npm run readings:generate`を実行して`src/lib/ruby/readings.generated.json`を更新し、案内ページと新しい画面の文言に読みの抜けや誤りが残らないことを`npm run test:unit -- scripts/__tests__/ruby-readings.test.ts src/lib/ruby/__tests__/readings-artifact.test.ts`で確かめる。生成結果で読みが欠ける語や誤る語があれば、確認できた読みだけを`src/lib/ruby/overrides.ts`へ登録してから再確認する。
- [x] 3.2 `npm run lint`、`npm run typecheck`、`npm run test:unit`、`npm run build`を通し、`/usage`の画面で案内文、3行の例文、コピーボタンが表示され、コピー操作の成否が通知されることを確認する。

## Workflow follow-up

- 実装と確認が済んだら、変更をアーカイブし、`guide-content`の仕様へ反映する。
