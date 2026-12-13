# Tasks

## 1. 辞書と初期化設定

- [x] 1.1 `src/lib/ruby/__tests__/rubyful-config.test.ts` を追加し、辞書が空でないこと、各項目の表記に漢字があり読みが空でないひらがなであること、`神保町`・`番町`・`九段`・`和泉橋` の読みが入っていること、`麹町`・`大手町`・`神田小川町`・`神田司町` を登録していないこと、`buildRubyfulOptions(true)` が同じ辞書・既存のセレクタ・トグル設定を返すことを書いて失敗させる。`DATA_STATE_DIR=.jest/state NODE_ENV=test npx jest --selectProjects unit src/lib/ruby/__tests__/rubyful-config.test.ts` で RED を確かめる。
- [x] 1.2 `src/lib/ruby/rubyful-config.ts` に `CUSTOM_READINGS` と `buildRubyfulOptions` を実装し、1.1 のテストを GREEN にする。
- [x] 1.3 登録する39語を、代表的な施設名・バス停名に埋めた文字列として `customReadings` 付きで Rubyful API へ送り、`神田神保町一丁目` が `かんだじんぼうちょういちちょうめ`、`和泉橋出張所` が `いずみばししゅっちょうしょ` になるなど、辞書の読みが最長一致で返ることを確かめる。期待と違う語は辞書を直す。

## 2. 初期化への適用

- [x] 2.1 `src/components/layouts/__tests__/SidebarLayout.test.tsx` で `next/script` の `onLoad` を取り出せるようにモックし、`ruby-preference` をモックしたうえで、初期化が `customReadings` に `CUSTOM_READINGS` を渡して呼ばれるテストを追加する。`DATA_STATE_DIR=.jest/state NODE_ENV=test npx jest --selectProjects unit src/components/layouts/__tests__/SidebarLayout.test.tsx` で RED を確かめる。
- [x] 2.2 `src/types/rubyful.d.ts` の初期化オプションへ `customReadings` を足し、`SidebarLayout` が `buildRubyfulOptions(savedPreference)` の戻り値を `init` へ渡すようにする。2.1 のテストを GREEN にする。

## 3. 固有名詞の見出しへルビを戻す

- [x] 3.1 次の契約テストを、ルビを付ける側へ書き換えて失敗させる。`PageHeader.test.tsx` から `titleRuby={false}` のテストを削り、h1 が常に `ruby-text` を持つことを確かめる。`Breadcrumbs.test.tsx` を、nav は `ruby-text` を持たず、各ラベルの文字が `span.ruby-text` に包まれ、現在位置の `aria-current` がその外側の要素に残る契約へ書き換える。`getByText` が内側のspanを返すため、`closest("[aria-current='page']")` で現在位置を確かめる形にする。場所詳細ページのテストで h1 が `ruby-text` を持ち、ルビ対象であることを確かめる。`DestinationFacilitySection.test.tsx` で施設名の h2 が `ruby-text` を持つことを確かめる。`RouteSearchResults.test.tsx` で OSM要素名の h2 が `ruby-text` を持つことを確かめる。`BusStopMemo.headings.test.tsx` で停留所名の h3 が `ruby-text` を持つことを確かめる。`Breadcrumbs.test.tsx` と対象テストを実行して RED を確かめる。
- [x] 3.2 `PageHeader` から `titleRuby` を削除し、場所詳細ページの `titleRuby={false}` を外す。`DestinationFacilitySection` と `OsmDestinationSection` の h2、`BusStopMemo` の h3 に `ruby-text` を戻す。`Breadcrumbs` はラベルの文字を `<span className="ruby-text">` で包み、リンクと現在位置の要素自体には `ruby-text` を付けない。3.1 のテストを GREEN にする。
- [x] 3.3 `DATA_STATE_DIR=.jest/state NODE_ENV=test npx jest --selectProjects unit src/components/layouts src/components/features/__tests__/DestinationFacilitySection.test.tsx src/components/features/__tests__/RouteSearchResults.test.tsx src/components/discussion/__tests__/BusStopMemo.headings.test.tsx "src/app/locations/location-detail/[id]/__tests__"` を実行し、パンくずのspan契約を含めて通ることを確かめる。`npx eslint src/lib/ruby src/types/rubyful.d.ts src/components/layouts src/components/features/DestinationFacilitySection.tsx src/components/features/OsmDestinationSection.tsx src/components/discussion/BusStopMemo.tsx "src/app/locations/location-detail/[id]/page.tsx"` と `npm run typecheck` が通ることを確かめる。

## 4. 一覧・カード・候補へのルビ拡大

- [x] 4.1 `LocationSuggestions.test.tsx` にカテゴリ名と施設名が `ruby-text` を持ち、施設ボタン全体は持たない契約を足す。`LocationCandidates.test.tsx` に候補の名前と住所が `ruby-text` を持ち、候補ボタン全体は持たない契約を足す。`page.visual-contract.test.tsx` にカードの施設名と地域名、町字の見出しが `ruby-text` を持ち、カードのリンク全体は持たない契約を足す。対象テストを実行して RED を確かめる。
- [x] 4.2 `LocationSuggestions` のカテゴリ summary と施設名、`LocationCandidates` の名前と住所、場所一覧ページの町字の見出し・カードの施設名・地域名に `ruby-text` を付ける。カード全体のリンクと候補ボタンの全体には付けない。4.1 のテストを GREEN にする。
- [x] 4.3 `DATA_STATE_DIR=.jest/state NODE_ENV=test npx jest --selectProjects unit --runTestsByPath src/components/features/__tests__/LocationSuggestions.test.tsx src/components/features/__tests__/LocationCandidates.test.tsx "src/app/locations/[category-id]/__tests__/page.visual-contract.test.tsx"` を実行し、`npx eslint src/components/features/LocationSuggestions.tsx src/components/features/LocationCandidates.tsx "src/app/locations/[category-id]/page.tsx"` と `npm run typecheck` が通ることを確かめる。

## 5. 状態バッジと操作ボタンへのルビ

- [x] 5.1 `BarrierAccessibility.test.tsx` を、状態バッジの文字と参照リンクのラベルが `ruby-text` を持ち、バッジ本体とリンク本体は持たない契約へ書き換える。`page.visual-contract.test.tsx` に営業状態バッジが `ruby-text` を持ち、「ここへ行く」「編集する」のラベルが `ruby-text` を持つ契約を足す。対象テストを実行して RED を確かめる。
- [x] 5.2 `WheelchairStatusBadge` の状態文字、営業状態のバッジ、`DestinationLink`・`EditLocationLink`・車いす情報の参照リンクのラベルに `ruby-text` を付ける。バッジの高さを変えるCSSは足さない。5.1 のテストを GREEN にする。
- [x] 5.3 `DATA_STATE_DIR=.jest/state NODE_ENV=test npx jest --selectProjects unit --runTestsByPath src/components/features/__tests__/BarrierAccessibility.test.tsx "src/app/locations/location-detail/[id]/__tests__/page.visual-contract.test.tsx"` を実行し、`npx eslint src/components/features/BarrierAccessibility.tsx "src/app/locations/location-detail/[id]/page.tsx"` と `npm run typecheck` が通ることを確かめる。
- [x] 5.4 バッジとボタンのルビが白背景で白くならないよう、`.badge rt` と `.btn rt` の色を本文色にし、CSS契約テストと実レンダリングでコントラストを確かめる。

## 6. サイト情報ページの辞書とカードの2列化

- [x] 6.1 `rubyful-config.test.ts` に「低床」「町名」「町字」「10月」「25日」の読みを足す。`page.visual-contract.test.tsx` のグリッド契約を `lg:grid-cols-2` に変える。対象テストを実行して RED を確かめる。
- [x] 6.2 `CUSTOM_READINGS` に5語を加え、場所一覧のグリッドを `lg:grid-cols-2` にする。6.1 のテストを GREEN にする。
- [x] 6.3 `DATA_STATE_DIR=.jest/state NODE_ENV=test npx jest --selectProjects unit --runTestsByPath src/lib/ruby/__tests__/rubyful-config.test.ts "src/app/locations/[category-id]/__tests__/page.visual-contract.test.tsx"` を実行し、Puppeteerで `/beginners-guide`・`/usage`・`/award`・`/license`・`/locations/1304` をルビONで開いて、追加した語の読みと2列のカードを確認する。
- [x] 6.4 `風ぐるま` の語全体登録を外し、目次・受賞・ライセンス・usageの素のテキストを `風(かざ)ぐるま` の手書きルビに揃える。`GuideArticle.test.tsx`・`award/page.test.tsx`・`license/page.sections.test.tsx` を GREEN にし、実レンダリングで目次・受賞・ライセンスが `風(かざ)ぐるま` になることを確かめる。
- [x] 6.5 案内・ライセンスの全文をAPIで再監査し、`区内中`（ちゅう）、`街区`（まち）を辞書に加える。実レンダリングで、usageの「区内中」、ライセンスの「街区」の読みを確かめる。
- [x] 6.6 `スロープ板`・`前払い`・`支払い`・`支払方法` の語全体登録と手書きルビを外し、Rubyfulの自動処理に任せる。実レンダリングで、`スロープ板` に特別なルビが付かず、`前払い` が `前払(まえばら)い`、`支払い` が `支払(しはら)い`、`支払方法` が `支払(しはら)方法` になることを確かめる。
- [x] 6.7 辞書の表記からひらがな・カタカナを排除し、`替`→か、例外として`両替`・`代替`を登録する。`日本`はデフォルトの`にっぽん`に任せる。サイト全体119ページをPuppeteerで巡回し、rubyの基底にひらがな・カタカナが0件であること、日本大学・日本カメラ博物館・日本キリスト教団富士見町教会が`にっぽん`で読め、並べ替えが`ならべかえ`になることを確かめる。
- [x] 6.8 `内神田` が `内(うち)神田(かんだ)` に分かれるため、漢字のみの固有名詞として `内神田 → うちかんだ` を追加する。実レンダリングで、地域見出しの `内神田` が1つのルビ区画になることを確かめる。
- [x] 6.9 単字 `替` と保護用の `両替`・`代替` を辞書から外し、`並べ替え` の見出しを `並べ<ruby>替<rt>か</rt></ruby>え` にする。実レンダリングで `替(か)` になり、読み上げ名が `並べ替え` のままであることを確かめる。
- [x] 6.10 日本語を含むテキスト専用バッジ（警告・階段・坂道・議論ページ）に `ruby-text` を付ける。サイト全体を巡回して、漢字を含むバッジでルビのないものが残らないことと、警告バッジの実レンダリングを確かめる。
- [x] 6.11 経路検索結果の停留所名・住所・時刻・路線名・乗換案内・徒歩リンク・エラー文、入力フォームの凡例、場所詳細の地域名・バス停名・警告説明・徒歩リンク、写真の「写真」に `ruby-text` を付ける。
- [x] 6.12 全ページをPuppeteerで巡回し、可視の漢字が `.ruby-text` の外に残らないことを確認する。対象外は、画面に表示しない文字、営業時間の一覧、写真の作者名とライセンスとする。
- [x] 6.13 DaisyUIのbadge・btn・tab・card-title・collapse-title・menu・fieldset-legendで、コンポーネント自身の `ruby-text` を内側のspanへ移す。
- [x] 6.14 全ページを巡回し、flexコンポーネントの直下に複数のruby区画や直接のテキストが残らないことを確認する。バッジ・ボタン・カード見出し・経路結果のスクリーンショットを目視で確認する。
- [x] 6.15 Rubyfulの読み込みを `lazyOnload` にし、設定ページなどクライアント描画ページでルビが消えないことを確認する。

## 7. 統合確認

- [x] 7.1 `npm test` を実行し、単体・サーバーの全テストが通ることを確かめる。
- [x] 7.2 `openspec validate add-custom-reading-dictionary --strict` を実行し、仕様差分とタスクの形式に指摘がないことを確かめる。
- [x] 7.3 ローカルのNext.jsを起動し、Puppeteerで場所詳細・場所一覧・施設選択・住所候補をルビONで開き、バッジ・ボタン・カードの実レンダリングを確認する。バッジからルビがはみ出しても文字が欠けず、注釈のコントラストが保たれることを確かめる。

## Workflow follow-up

- デプロイ後、ルビONで場所詳細（千代田区神保町出張所・区民館）、結果ページの施設名（和泉橋出張所）、コミュニティによるアドバイスのバス停名（神田神保町一丁目）を開き、読みと行の崩れを確認する。パンくずの施設名ラベルが1行のままで、語間に隙間が入らないことも確認する。場所一覧のカード、施設選択、住所候補で、画像・アイコン・状態バッジがルビONでも残ることを確認する。案内ページと受賞ページで、風ぐるま・低床・前払い・スロープ板・町名・並べ替え・町字・日付の読みを確認する。
- レビュー後に変更をアーカイブし、`ruby-readings` の新規仕様と `location-ui`・`route-search-results`・`route-search-form`・`breadcrumb-navigation` の差分が main spec へ反映されたことを確かめる。
