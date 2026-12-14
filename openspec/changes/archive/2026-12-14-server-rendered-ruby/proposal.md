# Proposal

## Why

ルビは、画面の文字を外部のルビ付与APIへ送り、返ったHTMLで要素の`innerHTML`を置き換えて付いている。そのため表示のたびに本文が第三者へ渡り、外部APIの可用性と遅延に表示が左右され、ReactのDOMを壊さないための遅延読み込み・再試行・読み上げ用の二重化が積み上がっている。一方、印刷PDFは別の固定辞書でルビを組み、Webと紙で同じ語の読みが一致しない。

ルビを必要とする語は、画面の文言、施設名、停留所名、住所、案内文として既に有限で、ビルド時に読み辞書へ変換できる。解析器をビルド時の工具にすれば、サーバーで最初からルビを組み、Webと紙が同じ辞書を共有し、ブラウザから外部通信を消せる。

## What Changes

- **BREAKING** ルビの対象を読み辞書に載る語だけに絞る。数字・時刻の自動ルビはやめる。地点索引（OSM）の名前と利用者投稿の本文には付けない。
- ビルド時に、画面の文言・施設名・停留所名・住所・案内文から読み辞書を生成する。手書きの上書き辞書を併合し、上書きを優先する。
- 実行時は辞書の最長一致で文字を区切り、`<ruby>`をサーバー側のHTMLに組む。初回描画からルビがある。
- 表示切替は自前のボタンとCSSで行い、保存値はlocalStorageに持つ。Rubyful v2の読み込み、初期化、DOM再処理の遅延と再試行、`.ruby-text`の目印、読み上げ用の二重化を削除する。
- 印刷PDFも同じ読み辞書を使う。停留所名・施設名・住所にも読みを添え、OSM要素名には添えない。
- ルビ付与のための外部通信を全廃する。

## Capabilities

### New Capabilities

- `ruby-rendering`: サーバーでルビを組み、初回描画から表示し、利用者の設定で切り替え、外部へ文字を送らない。

### Modified Capabilities

- `ruby-readings`: 辞書をビルド時の生成物と手書きの上書きで構成し、数字・時刻は自動で登録しない。
- `breadcrumb-navigation`: パンくずのルビ要件を、実行時ルビ付与の走査ではなくサーバー描画の連続表示として定める。
- `location-ui`: 見出しとバッジのルビ要件から、Rubyfulの初期化を前提とする記述を外す。
- `route-search-form`: 入力操作の要件から、Rubyfulの有効化を前提とする記述を外し、切替後も操作できることを保つ。
- `route-search-results`: 時刻のルビを廃止し、地点行のOSM名の除外を保ち、Rubyfulを前提とする記述を外す。
- `printed-route-sheet`: ルビの対象を辞書語へ広げ、読みの出所とOSM名の除外を定める。
- `printed-location-access-sheet`: 施設名・停留所名のルビを辞書の読みで許し、OSM名は除外する。

## Impact

- 新規: 読み辞書の生成スクリプト、`src/lib/ruby/`（辞書・ルビ区間・`Ruby`コンポーネント）、印刷PDFへのルビ供給。
- 削除: `SidebarLayout`のRubyful読み込み、`RubyWrapper`、`observeRubyToggle`、`ButtonLabel`、`.ruby-text`、`src/types/rubyful.d.ts`。
- 変更: ルビ対象の画面64ファイル・357箇所、関連する契約テスト32ファイル、`src/lib/pdf/ruby.ts`と`typography.ts`、`src/lib/preferences/ruby-preference.ts`、`globals.css`、使い方ページ、アクセシビリティ方針。
- 依存: ビルド時のみ`kuromojin`（MIT AND Apache-2.0、辞書同梱）。ランタイム依存は増やさない。ライセンス一覧と依存管理の対象へ加える。
