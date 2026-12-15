# Tasks

## 1. 共通部品のルビ境界

- [x] 1.1 `RubyText`が`ruby`・`rt`・`rp`の内側を変更しないことを、手書きルビを含む木の描画テストに書き、失敗することを確認する（RED）
- [x] 1.2 `OPAQUE_ELEMENTS`へ`ruby`・`rt`・`rp`を加え、1.1のテストと既存のルビのテストが通ることを確認する（GREEN）
- [x] 1.3 受賞ページの説明文で「乗換案内」「取組」「行政課題解決賞」「受賞」にルビが付き、「風」のルビが1つであることを描画テストに書き、失敗することを確認する（RED）
- [x] 1.4 `PageHeader`の説明文をFragmentで渡したときにもルビが付く単体テストを書き、失敗することを確認する（RED）
- [x] 1.5 `PageHeader`の`withRuby`を`RubyText`に置き換え、1.3と1.4が通ることを確認する（GREEN）。受賞ページ、ホームのエラーページ、ホームのフォームの手書きルビを外し、基底文字が変わらないことをテストで確認する
- [x] 1.6 `Card`のReactNodeの見出しにルビが付く単体テストを書き、失敗することを確認してから、`typeof title === "string"`の分岐を`RubyText`に置き換え、通ることを確認する

## 2. ライセンスページと辞書の生成元

- [x] 2.1 `collectTexts()`が`openDataLicenses.json`の`name`と`licenseName`、および`app-config.json.example`の支援の見出しと本文を取り込み、告知文は取り込まないことを単体テストに書き、失敗することを確認する（RED）。あわせて「参照」「標高」「基盤」「労働災害」「仕事」が辞書で読めることをテストする
- [x] 2.2 `collectTexts()`へ2つの入力を加え、`npm run readings:generate`で生成物を更新し、2.1と`readings-artifact.test.ts`が通ることを確認する（GREEN）。生成物の差分を確認し、既存の語の読みが意図せず変わっていないことを確かめる
- [x] 2.3 ライセンスページの表の見出しとオープンデータ名にルビが付く描画テストを書き、失敗することを確認する（RED）。3つの`table`を`RubyText`で包み、`renderKazaguruma`を削除して、通ることを確認する（GREEN）
- [x] 2.4 `並べ替え`が「並(なら)べ替(か)え」と読まれることをテストに書き、失敗することを確認してから上書き辞書へ区間付きで登録する（GREEN）。場所一覧の手書きルビを外し、表示が変わらないことを描画テストで確認する
- [x] 2.5 `Announcement`の本文から`RubyText`を外し、見出し「運営からのお知らせ」には辞書のルビが付き、本文には付かないことを描画テストで確認する
- [x] 2.6 現在のチェックアウトに`app-config.json`があるとき、その告知文が`collectTexts()`の結果に含まれず、`app-config.json.example`の告知文も含まれないことを単体テストで確認する。設定ファイルが無い環境ではスキップする

## 3. 裸の文字の掃討

- [x] 3.1 本番TSXの裸の文字を検出する契約テストを追加し、現状の違反一覧が出て失敗することを確認する（RED）。検出規則と除外は`design.md`の「被覆は静的AST検査と描画テストで守る」に従う
- [x] 3.2 3.1で検出した箇所の静的文言を`RubyText`で包み、契約テストが通ることを確認する（GREEN）。表のセル、空状態の見出し、読み込み中の表示、並べ替えの説明を含める
- [x] 3.3 `InputField`のエラー、`LocationFieldset`の範囲外・遠すぎの警告、`HomeRouteForm`の検索不可メッセージ、`RouteResultCommunity`の境界メッセージを`RubyText`で包み、各コンポーネントのテストでルビが付くことを確認する
- [x] 3.4 `Link`直下の「発生元の画面へ戻る」（利用制限ページ）を包み、契約テストの違反一覧が空であることを確認する
- [x] 3.5 掃討で触れたDaisyUIの`badge`・`btn`・`card-title`・`fieldset-legend`が、既存の`span-structure-contract`と`gap-0`の契約を保つことを確認する

## 4. 統合検証

- [x] 4.1 `npm run lint`が通ることを確認する
- [x] 4.2 `npm run typecheck`が通ることを確認する
- [x] 4.3 `npm test`が通り、追加した契約テストと描画テストを含めて失敗が無いことを確認する
- [x] 4.4 `npm run build`が通り、`.next/server/app/award.html`と`.next/server/app/license.html`に`ruby`と`rt`が含まれ、日付・住所・OSM要素名にはルビが付かないことを確認する
- [x] 4.5 開発サーバーで受賞、ライセンス、ホーム、場所一覧、会話、経路結果を開き、ルビの有無、折り返し、ルビ表示の切り替えを目視する
- [x] 4.6 `openspec validate ruby-coverage-completion --strict`が通ることを確認する

## Workflow follow-up

- レビュー要件を満たしたあとに変更をアーカイブし、`ruby-rendering`と`ruby-readings`の仕様へ反映する。
- アーカイブ後の仕様と実装が一致することを確認する。
