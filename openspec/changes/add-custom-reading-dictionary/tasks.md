# Tasks

## 1. 辞書と初期化設定

- [ ] 1.1 `src/lib/ruby/__tests__/rubyful-config.test.ts` を追加し、辞書が空でないこと、各項目の表記に漢字があり読みが空でないひらがなであること、`神保町`・`番町`・`九段`・`和泉橋` の読みが入っていること、`麹町`・`大手町`・`神田小川町`・`神田司町` を登録していないこと、`buildRubyfulOptions(true)` が同じ辞書・既存のセレクタ・トグル設定を返すことを書いて失敗させる。`DATA_STATE_DIR=.jest/state NODE_ENV=test npx jest --selectProjects unit src/lib/ruby/__tests__/rubyful-config.test.ts` で RED を確かめる。
- [ ] 1.2 `src/lib/ruby/rubyful-config.ts` に `CUSTOM_READINGS` と `buildRubyfulOptions` を実装し、1.1 のテストを GREEN にする。
- [ ] 1.3 登録する39語を、代表的な施設名・バス停名に埋めた文字列として `customReadings` 付きで Rubyful API へ送り、`神田神保町一丁目` が `かんだじんぼうちょういちちょうめ`、`和泉橋出張所` が `いずみばししゅっちょうしょ` になるなど、辞書の読みが最長一致で返ることを確かめる。期待と違う語は辞書を直す。

## 2. 初期化への適用

- [ ] 2.1 `src/components/layouts/__tests__/SidebarLayout.test.tsx` で `next/script` の `onLoad` を取り出せるようにモックし、`ruby-preference` をモックしたうえで、初期化が `customReadings` に `CUSTOM_READINGS` を渡して呼ばれるテストを追加する。`DATA_STATE_DIR=.jest/state NODE_ENV=test npx jest --selectProjects unit src/components/layouts/__tests__/SidebarLayout.test.tsx` で RED を確かめる。
- [ ] 2.2 `src/types/rubyful.d.ts` の初期化オプションへ `customReadings` を足し、`SidebarLayout` が `buildRubyfulOptions(savedPreference)` の戻り値を `init` へ渡すようにする。2.1 のテストを GREEN にする。

## 3. 固有名詞の見出しへルビを戻す

- [ ] 3.1 次の契約テストを、ルビを付ける側へ書き換えて失敗させる。`PageHeader.test.tsx` から `titleRuby={false}` のテストを削り、h1 が常に `ruby-text` を持つことを確かめる。`Breadcrumbs.test.tsx` を、nav は `ruby-text` を持たず、各ラベルの文字が `span.ruby-text` に包まれ、現在位置の `aria-current` がその外側の要素に残る契約へ書き換える。`getByText` が内側のspanを返すため、`closest("[aria-current='page']")` で現在位置を確かめる形にする。場所詳細ページのテストで h1 が `ruby-text` を持ち、ルビ対象であることを確かめる。`DestinationFacilitySection.test.tsx` で施設名の h2 が `ruby-text` を持つことを確かめる。`RouteSearchResults.test.tsx` で OSM要素名の h2 が `ruby-text` を持つことを確かめる。`BusStopMemo.headings.test.tsx` で停留所名の h3 が `ruby-text` を持つことを確かめる。`Breadcrumbs.test.tsx` と対象テストを実行して RED を確かめる。
- [ ] 3.2 `PageHeader` から `titleRuby` を削除し、場所詳細ページの `titleRuby={false}` を外す。`DestinationFacilitySection` と `OsmDestinationSection` の h2、`BusStopMemo` の h3 に `ruby-text` を戻す。`Breadcrumbs` はラベルの文字を `<span className="ruby-text">` で包み、リンクと現在位置の要素自体には `ruby-text` を付けない。3.1 のテストを GREEN にする。
- [ ] 3.3 `DATA_STATE_DIR=.jest/state NODE_ENV=test npx jest --selectProjects unit src/components/layouts src/components/features/__tests__/DestinationFacilitySection.test.tsx src/components/features/__tests__/RouteSearchResults.test.tsx src/components/discussion/__tests__/BusStopMemo.headings.test.tsx "src/app/locations/location-detail/[id]/__tests__"` を実行し、パンくずのspan契約を含めて通ることを確かめる。`npx eslint src/lib/ruby src/types/rubyful.d.ts src/components/layouts src/components/features/DestinationFacilitySection.tsx src/components/features/OsmDestinationSection.tsx src/components/discussion/BusStopMemo.tsx "src/app/locations/location-detail/[id]/page.tsx"` と `npm run typecheck` が通ることを確かめる。

## 4. 統合確認

- [ ] 4.1 `npm test` を実行し、単体・サーバーの全テストが通ることを確かめる。
- [ ] 4.2 `openspec validate add-custom-reading-dictionary --strict` を実行し、仕様差分とタスクの形式に指摘がないことを確かめる。

## Workflow follow-up

- デプロイ後、ルビONで場所詳細（千代田区神保町出張所・区民館）、結果ページの施設名（和泉橋出張所）、コミュニティによるアドバイスのバス停名（神田神保町一丁目）を開き、読みと行の崩れを確認する。パンくずの施設名ラベルが1行のままで、語間に隙間が入らないことも確認する。
- レビュー後に変更をアーカイブし、`ruby-readings` の新規仕様と `location-ui`・`route-search-results`・`breadcrumb-navigation` の差分が main spec へ反映されたことを確かめる。
