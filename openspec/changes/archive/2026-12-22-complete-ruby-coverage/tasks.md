# Tasks

## 1. 画面文言の抽出をASTにする

- [x] 1.1 `scripts/lib/ruby-readings.ts` の文字列収集をTypeScriptのASTへ置き換え、文字列リテラル・テンプレートリテラルの静的区間・JSXテキストを集め、コメントと`RubyText`が辿らない要素・`aria-hidden`・`sr-only`の文字を除く。`scripts/__tests__/ruby-readings.test.ts`に、コメントと非表示要素の文字が入らず、JSXテキストとテンプレートの静的区間が入ることを確かめるテストを追加する。
- [x] 1.2 案内文の収集を、見出し・段落・リスト・表セルなど表示する単位に分ける。`scripts/__tests__/ruby-readings.test.ts`で、案内文が表示単位ごとに得られることを確かめる。
- [x] 1.3 辞書を再生成し、`npm run readings:generate`と`src/lib/ruby/__tests__/readings-artifact.test.ts`で生成物の一致を確かめる。

## 2. 複合語の生成単位を広げる

- [x] 2.1 `scripts/lib/ruby-readings.ts`の語の切り出しを、助詞・助動詞・記号・数詞を境界にし、自立語と接頭辞・接尾辞、読みの得られるかなだけの語を1つの単位として扱う形にする。1文字だけの語と数字を含む語を生成しないことを、`scripts/__tests__/ruby-readings.test.ts`で確かめる。
- [x] 2.2 `神田さくら館`・`ニコライ堂`・`非対応`・`再読み込み`の生成結果とルビの区間を確かめ、すべての漢字に読みが付くようにする。`神田岩本`と`岩本町`の上書き優先の既存テストも通す。
- [x] 2.3 辞書を再生成し、`npm run readings:generate`と`src/lib/ruby/__tests__/readings-artifact.test.ts`で生成物の一致を確かめる。

## 3. 読みの抜けの判定を1文字以上へ広げる

- [x] 3.1 `src/lib/ruby/coverage.ts`の判定を、素の漢字が1文字でも残れば対象にする。数字の漢字と、数字をともなう日付・時刻の単位は対象にしない。`src/lib/ruby/__tests__/coverage.test.ts`で「於」「館」「再」を検出し、「一」「10月25日」「9時49分」を対象にしないことを確かめる。
- [x] 3.2 `scripts/check-ruby-coverage.ts`の停留所名・路線名の警告を、1文字以上の抜けへ広げる。`scripts/__tests__/stop-readings.test.ts`または新しいテストで、1文字の抜けを含む名前が警告されることを確かめる。
- [x] 3.3 `src/app/__tests__/ruby-coverage-contract.test.ts`の契約を、ルビの対象になる文字列が辞書で素の漢字を1文字も残さないことを確かめる形へ広げる。検出と許可をテスト用の文字列で確かめる。
- [x] 3.4 トイレ一覧の状態バッジ（車いす対応・一部対応・非対応・情報なし）がルビの要素を通ることを描画テストで確かめる。`src/components/features/__tests__/NearbyToiletList.test.tsx`に4状態を描画し、`ruby`と`rt`があり、`rt`を除いた基底文字が変わらないことを確かめるテストを追加し、現状の`<span>{status.state}</span>`で失敗することを確認する。

## 4. 抜けを上書きと描画で解消する

- [x] 4.1 施設名・地域名・カテゴリ名・画面文言の全件を辞書で変換する検査テストを追加し、現時点の抜け（少なくとも「於玉湯」の「於」と「西神田コスモス館」の「館」）を一覧で検出できるようにする。
- [x] 4.2 `src/lib/ruby/overrides.ts`に、自動で読めない固有名詞（`於玉湯`・`遊就館`・`梅の湯`）と、短い上書きが分断する長い語（`出発地点`・`目的地点`）を、語全体または区間付きで登録する。`src/lib/ruby/__tests__/readings.test.ts`で各漢字の読みを確かめる。
- [x] 4.3 4.1の全件検査で残った施設名・地域名・カテゴリ名・画面文言の抜けを、文脈を含む長い表記の上書きまたは複合語の生成規則で解消する。1文字だけの上書きを追加せず、全件検査が通ることを確かめる。
- [x] 4.4 停留所名・路線名の辞書を再生成し、`npm run readings:generate`、`npm run readings:stops`、`npm run readings:check`、生成物の一致テストをすべて通す。`readings:check`に読みの無い停留所名・路線名が出ないことを確かめる。
- [x] 4.5 `src/components/features/NearbyToiletList.tsx`の状態バッジの文字を`RubyText`で包み、バッジの外枠・アイコン・文字のspanの構造を保つ。`NearbyToiletList.test.tsx`の`getByText`による状態の取得を、`rt`を除いた基底文字で判定するよう更新し、3.4の描画テストを通す。

## 5. 統合と目視確認

- [x] 5.1 `npm test`、`npm run typecheck`、`npm run lint`、`npm run build`を通す。被覆の検査と、数字・日付・時刻、住所、OSM要素名、利用者投稿の本文、運営からのお知らせの本文にルビが付かない既存のテストが通ることを確かめる。
- [x] 5.2 開発サーバーで場所一覧の「於玉湯」「西神田コスモス館」「遊就館」、経路検索結果の停留所名、経路検索結果と場所詳細のトイレ一覧の状態バッジ（「情報なし」など）、案内ページ、場所詳細を開き、ルビの有無、読み、折り返しを目視する。AGENTS.mdの手順に従い、`localhost/a11y-chrome:latest`を`--entrypoint /usr/bin/chromium`と`--network=host`で起動し、`--headless=new --no-sandbox`で撮影する。
