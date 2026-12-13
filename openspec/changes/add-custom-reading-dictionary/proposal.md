# Proposal

## Why

施設名・バス停名は固有名詞であり、実行時ルビ付与の辞書が地名や施設名の読みを持たないため、誤った読みが付くことを避けてルビ対象から外してきた。パンくずは、ラベルの文字が複数のルビ区画へ分かれて語間に隙間が入るため、対象から外していた。Rubyful v2 は `customReadings` で表記ごとの読みを指定でき、通常の形態素解析より優先される。本番の固有名詞で誤る読みを辞書に登録すれば、固有名詞にもルビを戻せる。

## What Changes

- Rubyful v2 の初期化に、表記と読みの対応を持つカスタム読み仮名辞書を渡す。
- 辞書は誤読が確認できた固有名詞だけを収録し、クライアントに同梱する。
- 場所詳細ページの見出し（h1）にルビを戻す。`PageHeader` の `titleRuby` 指定は使わなくなるため削除する。
- 結果ページの目的地の施設名（h2）と、コミュニティによるアドバイスのバス停名（h3）にルビを戻す。
- パンくずの各ラベルを1つのspanで包み、そのspanをルビ対象に戻す。ルビが辞書セグメント単位に分かれても、ラベルは1つの要素のまま並べる。
- 「よく利用される施設から選択」のカテゴリ名と施設名、場所一覧の地域名とカードの施設名、住所検索の候補にもルビを広げる。カード全体・状態バッジ・操作ボタンは対象外のままとする。経路の地点行は変えない。

## Capabilities

### New Capabilities

- `ruby-readings`: 実行時ルビ付与に渡すカスタム読み仮名辞書の内容と、初期化への適用を定める。

### Modified Capabilities

- `location-ui`: 場所詳細の見出しをルビ対象外とする要件を、辞書の読みでルビを振る要件へ置き換える。
- `route-search-results`: 結果ページの施設名とバス停名の見出しをルビ対象外とする要件を、ルビを振る要件へ置き換える。
- `route-search-form`: 施設選択のカテゴリ名・施設名と住所検索の候補にルビを振る要件を追加する。
- `guide-content`: 目次にも見出しのルビを表示し、読み上げ名は素の文字にする要件を追加する。
- `breadcrumb-navigation`: パンくずのラベルをルビ対象外とする要件を、ラベルを単一のspanで包んでルビを振る要件へ置き換える。

## Impact

- `src/lib/ruby/rubyful-config.ts`（新規。辞書と初期化設定）
- `src/types/rubyful.d.ts`
- `src/components/layouts/SidebarLayout.tsx`
- `src/components/layouts/PageHeader.tsx`
- `src/components/layouts/Breadcrumbs.tsx`
- `src/app/locations/location-detail/[id]/page.tsx`
- `src/components/features/LocationSuggestions.tsx`
- `src/components/features/LocationCandidates.tsx`
- `src/app/locations/[category-id]/page.tsx`
- `src/components/features/DestinationFacilitySection.tsx`
- `src/components/features/OsmDestinationSection.tsx`
- `src/components/discussion/BusStopMemo.tsx`
- 上記の単体テストと、場所詳細ページの見出し契約テスト、パンくずのDOM契約テスト
