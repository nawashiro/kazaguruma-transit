# Tasks

## 1. 読み辞書の生成

- [x] 1.1 `kuromojin`を`devDependencies`へ追加し、ライセンスページのデータ源に`kuromojin`とIPADICの帰属を加える。`npm install`が成功し、`src/app/license`のテストが通ることを確認する。
- [x] 1.2 区切り関数の単体テストを先に書く。最長一致、漢字だけの語、末尾の送り仮名を外す区間、辞書にない語、数字を含む語、空文字を対象にする。`npm run test:unit`が失敗することを確認する。
- [x] 1.3 1.2のテストを通す区切り関数を`src/lib/ruby/annotate.ts`へ実装する。先頭文字の索引と最長一致を使い、`npm run test:unit`が通ることを確認する。
- [x] 1.4 抽出と解析の生成スクリプト`scripts/generate-ruby-readings.ts`を追加し、`readings:generate`を`package.json`へ登録する。`src/**`の文字列リテラルとJSXの文字、案内Markdownの明示ルビ以外の本文、`data/destinations.json`の施設名を対象にし、`src/lib/ruby/readings.generated.json`を書き出す。2回実行して差分が出ないことと、生成物が空でないことを確認する。
- [x] 1.5 上書き辞書`src/lib/ruby/overrides.ts`へ現行の`CUSTOM_READINGS`を移し、送り仮名を挟む語（乗り換え、道のり）と数字を含む固定文言（10月、25日）に区間を明示する。上書きが生成より優先されるテストを通す。
- [x] 1.6 代表語のテストを追加する。「神田神保町一丁目」が「神保町」を1語として読むこと、「岩本町ほほえみプラザ」「九段教会」「低床」「町名」「区内中」「街区」「10月」「25日」、`9時49分`にルビが付かないことを確かめ、`npm run test:unit`を通す。
- [x] 1.7 数字を含む語と1文字の語が生成されないこと、および再生成した生成物が作業ツリーと一致することを確かめるテストを追加する。`npm run test:unit`が通ることを確認する。
- [x] 1.8 未カバー語のレポート`readings:report`を追加し、抽出した漢字語のうち読みを持たない語を一覧する。`npm run readings:report`を実行し、出力が読めることを確認する。

## 2. 表示部品と切り替え

- [x] 2.1 `Ruby`コンポーネントのテストを先に書く。辞書の語が`ruby`と`rt`になること、辞書にない語が素の文字になること、長い語が優先されること、`rt`が`aria-hidden`であること、外側が1つのインライン要素であることを確かめ、失敗を確認する。
- [x] 2.2 2.1のテストを通す`Ruby`を`src/lib/ruby/Ruby.tsx`へ実装する。`npm run test:unit`が通ることを確認する。
- [x] 2.3 `RubyToggle`と設定保存のテストを先に書く。クリックで`<html>`の`data-ruby`が切り替わること、`localStorage`の`rubyful-display-preference`へ保存されること、`aria-pressed`と可視名が状態を示すこと、保存値が再読み込み後に復元されることを確かめる。
- [x] 2.4 2.3のテストを通す`RubyToggle`と、`<head>`で`data-ruby`を設定する初期化スクリプトを実装する。`npm run test:unit`が通ることを確認する。
- [x] 2.5 CSSを更新する。`html[data-ruby="off"] rt`の非表示、無効時の行の高さ、badge・btnの読みの色を定義し、`ruby-accessibility-contract`のテストを新しい契約へ更新して通す。
- [x] 2.6 JavaScriptを無効にした状態と、保存値が壊れている状態で、ルビが既定の有効で表示されることを確認するテストを追加する。

## 3. 共通部品

- [x] 3.1 `Button`のラベルを`ButtonLabel`ではなく`Ruby`で組む。`Button`のテストと`span-structure-contract`を`ruby`のDOMへ更新し、通す。
- [x] 3.2 `PageHeader`の見出し・説明・補足が文字列のとき`Ruby`で組む。`PageHeader`のテストを更新して通す。
- [x] 3.3 `Card`の見出し、`Breadcrumbs`のラベル、バッジ部品を`Ruby`で組む。各コンポーネントのテストと`page-layout-contract`を更新して通す。
- [x] 3.4 DaisyUIのflexコンポーネント（badge、btn、tab、card-title、menu、fieldset-legend）で、ルビ付きの文字列が1つのインライン要素に収まり、区画間の余白が出ないことを確認するテストを追加して通す。

## 4. 画面

- [x] 4.1 サーバー描画の画面（トップ、場所一覧、場所詳細、経路検索結果、案内、受賞、ライセンス、使い方）の`.ruby-text`を`Ruby`へ置き換える。各画面のテストとvisual-contractテストを`ruby`のDOMへ更新し、通す。
- [x] 4.2 案内ページの描画を、明示ルビの区間はそのまま、素の文字の区間は`Ruby`で組む形へ変える。明示ルビが二重に付かないことのテストを追加して通す。
- [x] 4.3 経路検索結果の地点行を、OSM名は素、住所は`Ruby`、時刻は素にする。`StopTimeDisplay`と`IntegratedRouteDisplay`のテストを更新して通す。
- [x] 4.4 クライアントコンポーネント（入力フォーム、施設選択、住所候補、日時選択、設定、認証、サイドバー、フッター）のラベルを`Ruby`で組む。各テストを更新して通す。
- [x] 4.5 議論ページの投稿本文を素の文字のままにし、見出しと操作の文字にはルビを付ける。議論ページのテストを更新して通す。
- [x] 4.6 営業時間の一覧、写真の作者名とライセンスが素のままであることを確かめるテストを更新して通す。

## 5. 旧機構の削除

- [x] 5.1 `SidebarLayout`からRubyfulの読み込みと初期化、`observeRubyToggle`の購読を削除し、`RubyToggle`を配置する。`SidebarLayout`のテストを更新して通す。
- [x] 5.2 `RubyWrapper`、`ButtonLabel`と`withRubyLabels`、`src/lib/ruby/rubyful-config.ts`、`src/types/rubyful.d.ts`を削除する。`npm run typecheck`と`grep -rn "Rubyful"`で参照が残らないことを確認する。
- [x] 5.3 `src`から`.ruby-text`を削除し、`grep -rn "ruby-text" src`が空であることを確認する。
- [x] 5.4 削除に伴うテストを整理する。`rubyful-config`のテスト、`ruby-preference`の購読テスト、`ButtonLabel`の二重化契約を削除または差し替え、`npm test -- --runInBand --ci`を通す。
- [x] 5.5 使い方ページとウェブアクセシビリティ方針を更新する。ルビ財団のボタンの説明を削除し、自前の切替、外部へ文字を送らないこと、ルビの範囲を記載する。`docs/reference/releases/`へ破壊的変更を記載し、レビューで実装との一致を確認する。

## 6. 印刷PDF

- [x] 6.1 `src/lib/pdf/ruby.ts`を共有の区切り関数へ委譲し、`RUBY_READINGS`を上書き辞書の区間定義へ移す。`src/lib/pdf/__tests__/ruby.test.ts`を新しい区間に合わせて更新し、通す。
- [x] 6.2 `PdfPlaceDisplay`へ`labelFromLocationIndex`を追加し、`RoutePdfExport`が`RoutePlaceDisplay`から写す。型検査とPDF要求のテストを通す。
- [x] 6.3 紙面のルビを、固定の文言・施設名・停留所名・住所の辞書語へ広げ、OSM名・数字・時刻は素にする。`route-sheet.test.ts`と`location-sheet.test.ts`にケースを追加して通す。
- [x] 6.4 ルビの帯と折り返しが新しい語彙でも崩れないことを、`typography`の単体テストと紙面の検査で確認する。`npm run test:unit`と`npm run test:server`を通す。
- [x] 6.5 紙面の文字の大きさ（本文14pt・ルビ7pt）と余白の契約テストを通す。

## 7. 統合確認

- [x] 7.1 `npm run typecheck`、`npm run lint`、`npm test -- --runInBand --ci`を通す。
- [x] 7.2 `npm run accessibility`と`npm run accessibility:strict`を通す。
- [x] 7.3 ルビON/OFF、JavaScript無効、狭い画面、ブラウザ印刷で、文字の欠け・折り返し・コントラストを目視確認する。
- [x] 7.4 経路検索からPDF出力までを通し、Webと紙で同じ語に同じ読みが付くことを確認する。

## 確認の記録

- 7.2と7.3は、作業環境のChromeに共有ライブラリが無いため、PodmanのコンテナへChromiumを入れ、`CHROME_PATH`で包んで`npm run accessibility`と`npm run accessibility:strict`を実行した。5画面すべてaccessibility=1.00、color-contrast=1.00。
- 7.3の目視は、同じコンテナのChromiumへPuppeteerで接続し、ルビON/OFFと保存値の復元、JavaScript無効、幅320px、印刷媒体で確認した。読みの帯は行内に収まり、横スクロールは出ていない。印刷では切替ボタンを隠すようにした。
- 7.4は、`/api/transit`の経路検索結果から`/api/pdf/generate`へ要求を組み、返ったPDFの文字を調べた。出発地の読み、住所（九段南・丁目）の読みが紙面にあり、地点索引から得た目的地名（専修大学法科大学院前）の読みは無い。

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
