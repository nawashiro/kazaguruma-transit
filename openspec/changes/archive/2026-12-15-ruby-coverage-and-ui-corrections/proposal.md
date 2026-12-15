# Proposal

## Why

ルビを読み辞書の語だけに絞った結果、辞書に無い語が素のまま残り、画面の漢字の約1割が読めなくなった。停留所名と路線名はビルド時に存在しないためさらにひどく、半分近くがルビ無しである。加えて、数に限りがなく手作業で読みを直せない文字（地点索引の逆引きで得た住所や、住所検索の候補）にまでルビが付いており、読みの根拠が無い文字を利用者に見せている。数詞にルビを付ける例外も仕様に残り、「数字・時刻には付けない」という方針と実装が食い違う。案内ページには実装の仕組みが漏れ、操作説明の画像も消えた。サイドバーの字間と切替ボタンのポインタにも不具合がある。

## What Changes

- 辞書の生成元へ、地点データ（`public/generated/location-data.json`）のカテゴリ名と施設名を加える。
- 連続する名詞を1語にまとめ、送り仮名を挟む語も漢字ごとの区間として生成する（`障害者`、`東京都`、`使い方`）。
- 停留所名と路線名は、GTFSの取り込み時に読みを生成して辞書へ固定する。取り込み後に辞書へ無い名前があれば警告する。
- ルビの対象を「数が限られ、読みを確認して辞書に固定できる語」と定める。地域名・施設名・停留所名・画面の文言は対象に含め、誤読は辞書の上書きで直す。
- **BREAKING** 数に限りがなく手作業で直せない文字を対象外にする。経路結果の地点行の住所、住所検索の候補の名前と住所、PDFの地点見出しの住所からルビを外す。
- **BREAKING** 数詞のルビを撤去する。`10月`・`25日`の上書きと、数字を許す仕様の例外を消す。
- 使い方ページのふりがな節を「右下のボタンで、ふりがなをつける / 消すことができます。」の1文にし、削除されたGIFを戻す。
- サイドバーのラベルを1つのインライン要素にまとめ、異常な字間を直す。
- ルビ切替ボタンにポインタカーソルとフォーカスの見え方を与える。
- 誤って作られた`docs/reference/releases/2.6.0.md`を削除する（作業ツリーで実施済み）。

## Capabilities

### New Capabilities

なし

### Modified Capabilities

- `ruby-readings`: 生成元、語の区切り、数が限られる語の包含と住所・数詞の除外、停留所名と路線名の読みの固定を定める。
- `route-search-form`: 住所検索の候補から住所のルビを外す。
- `route-search-results`: 地点行の住所のルビを外す。
- `printed-route-sheet`: 紙面の地点見出しの住所のルビを外す。
- `guide-content`: 案内ページに実装の仕組みを書かないことを定める。

## Impact

- 辞書: `scripts/lib/ruby-readings.ts`、`scripts/generate-ruby-readings.ts`、新規`scripts/generate-stop-readings.ts`、`src/lib/ruby/annotate.ts`、`src/lib/ruby/overrides.ts`、`src/lib/ruby/readings.generated.json`、新規`src/lib/ruby/stop-readings.generated.json`、`package.json`。
- 画面: `src/components/features/LocationCandidates.tsx`、`src/components/features/StopTimeDisplay.tsx`、`src/components/layouts/Sidebar.tsx`、`src/components/ui/RubyToggle.tsx`、`src/app/globals.css`。
- PDF: `src/lib/pdf/route-sheet.ts`。
- 文書と画像: `content/guides/usage.md`、`public/images/rubyful.gif`（復元）、`docs/reference/releases/2.6.0.md`（削除）。
- テスト: `src/lib/ruby/__tests__/`、`LocationCandidates`・`Sidebar`・`RubyToggle`の契約テスト。
- 依存: `kuromojin`はビルドと取り込みのためだけに使い、実行時の依存は増やさない。
