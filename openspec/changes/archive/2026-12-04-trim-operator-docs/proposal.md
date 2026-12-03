# Proposal

## Why

`docs/how-to/` の9本は812行あるが、運用者が実際に打つコマンドと判断はその4割程度に収まる。残りはコードと`openspec/specs/`の写しであり、施設を1件追加するたびに件数表を手で直す作業を生んでいる（`b48ea753`がその実例）。写しは必ず腐り、腐った数字は運用者を誤らせる。

## What Changes

運用者が実行しない事実は書かない。実行する事実は、実行する順にだけ書く。

- `license-page.md`を19行から9行へ。`package.json`と`public/licenses/dependencies.json`への言及をやめ、人が編集する`src/lib/license/openDataLicenses.json`とビルド後の確認だけを残す。
- `analytics.md`を113行から83行へ。実装ファイル5件の列挙とイベント表を削り、`usage-measurement`仕様へ委ねる。GA4管理画面の手順とDebugViewの確認は残す。
- `docker-setup.md`を114行から80行へ。起動のたびに交通DBを捨てる等、気づけない失敗は残す。起動時の内部処理の説明は削る。
- `prepare-data.md`を86行から70行へ。封筒の4項目と再利用条件の列挙を削り、`osm-artifact-lifecycle`仕様へ委ねる。`--force`、`DATA_STATE_DIR`、初回の取得は残す。
- `update-geocode-index.md`を108行から45行へ。索引スキーマ、OSM要素の決定手順、`/api/geocode`の失敗時の挙動を削る。
- `update-location-data.md`を111行から51行へ。取得元の全列挙、件数11項目、写真取得の再試行仕様、キャッシュヘッダを削る。件数がずれたときの当たり先だけ残す。
- `update-walk-network.md`を95行から45行へ。スキーマ、`highway`14種の一覧、設計理由4段落を削る。階段と坂の警告の意味だけ残す。
- `update-destinations.md`を56行から35行へ。ビルド失敗条件の列挙を削り、`npm run build`での確認に畳む。
- `separate-osm-history.md`を削除する。実施済みの一回限りの履歴書き換えであり、同じ内容はタグ`v2.3.0`と`docs/reference/releases/2.3.0.md`に残る。**BREAKING** ではない。`2.3.0.md`のリンク1行を直す。
- `docs/reference/discussion.md`を76行から29行へ。kind番号・タグ名・権限表を削り、NIP原文へのリンクと有効化条件だけ残す。READMEの入口表を新しい行数に合わせる。
- `__tests__/app-config-contract.test.ts`の公開境界検査が`docs/how-to/analytics.md`を読むため、測定IDの記述を残す。

## Capabilities

### New Capabilities

- `documentation-governance`: 現行文書の配置、正本との一致、入口、リンク、外部原文と履歴の保全を定める。過去の変更`2026-10-27-modernize-documentation`が作った仕様が現行`openspec/specs/`へ同期されていないため、今回の要件と併せて新設する。

### Modified Capabilities

なし。文書の記述量は変わるが、アプリの振る舞いを定める要件は変えない。

## Impact

- 変更する文書: `docs/how-to/`の9本、`docs/reference/discussion.md`、`docs/reference/releases/2.3.0.md`、`README.md`。
- 削除する文書: `docs/how-to/separate-osm-history.md`。
- 影響するコード: なし。`__tests__/app-config-contract.test.ts`は読む対象のパスを変えない。
- 利用者向け画面: なし。`/license`、`/usage`、`/beginners-guide`の表示は変わらない。
