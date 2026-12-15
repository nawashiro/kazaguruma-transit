# Proposal

## Why

ルビを組む責務が`RubyText`と各コンポーネントの内側に分かれており、独自コンポーネントの境界で止まる。受賞ページの説明文とライセンスページの表は、辞書に読みがある語まで素のまま表示される。辞書の生成元にも、ライセンスのオープンデータ名と設定例の文言が入っていない。被覆を検査する仕組みが無いため、同じ漏れが画面ごとに残る。

## What Changes

- `RubyText`は`ruby`・`rt`・`rp`を不透明な部分木として扱い、手書きルビを入れ子にしない。
- `PageHeader`と`Card`は、文字列だけでなくReactNodeの見出し・説明も`RubyText`に通す。
- 受賞ページとホームの手書きルビを外し、辞書の`風ぐるま`と`乗換案内`に任せる。
- ライセンスページの3つの表を`RubyText`で包み、`renderKazaguruma`を削除する。
- `src/lib/license/openDataLicenses.json`の名前とライセンス名、`app-config.json.example`の支援の見出しと本文を辞書の生成元に加える。
- 運営からのお知らせは、頻繁に差し替わる本文だけをルビの対象外にし、辞書の生成元にも入れない。静的な見出しは対象に残す。
- `並べ替え`を上書き辞書に加え、`並べ替え`の手書きルビを外す。
- 共有部品と13ファイルの裸の文字を`RubyText`で包む。`InputField`のエラー、`LocationFieldset`の警告、`HomeRouteForm`の検索不可メッセージ、`RouteResultCommunity`の境界メッセージも含める。
- 裸の文字を検出する契約テストを追加する。ホスト要素直下のJSXテキストで、2字以上の漢字を含み数字を含まないものが`RubyText`または`Ruby`の外にあれば失敗する。除外は`sr-only`、`aria-hidden`、`option`、`select`、`textarea`、`ruby`、`rt`、属性側のJSXとする。
- 受賞文、ライセンス表、PageHeaderのFragment説明文、運営からのお知らせの見出しと本文に描画テストを追加する。

## Capabilities

### New Capabilities

なし

### Modified Capabilities

- `ruby-rendering`: ルビを組む責務の境界、共有コンポーネントの見出しと説明、手書きルビを入れ子にしないこと、被覆の契約テスト。
- `ruby-readings`: 辞書の生成元へのライセンスのオープンデータ名と設定例の追加、`並べ替え`の上書き、運営からのお知らせの本文の除外。

## Impact

- 仕組み: `src/lib/ruby/RubyText.tsx`、`src/components/layouts/PageHeader.tsx`、`src/components/ui/Card.tsx`。
- 画面: `src/app/award/page.tsx`、`src/app/license/page.tsx`、`src/app/page.tsx`、`src/components/features/HomeRouteForm.tsx`、`src/app/locations/**`、`src/app/discussions/**`、`src/components/features/DestinationSelector.tsx`、`src/components/features/LocationSortControls.tsx`、`src/components/features/OriginSelector.tsx`、`src/components/ui/InputField.tsx`、`src/components/features/LocationFieldset.tsx`、`src/components/features/RouteResultCommunity.tsx`、`src/components/features/Announcement.tsx`。
- 辞書: `scripts/lib/ruby-readings.ts`、`src/lib/ruby/overrides.ts`、`src/lib/ruby/readings.generated.json`、`src/lib/license/openDataLicenses.json`、`app-config.json.example`。
- テスト: `src/app/award/__tests__/`、`src/app/license/__tests__/`、`src/components/layouts/__tests__/PageHeader.test.tsx`、新規の被覆契約テスト。
