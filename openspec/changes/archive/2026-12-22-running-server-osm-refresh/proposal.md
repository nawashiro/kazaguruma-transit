# Proposal

## Why

OSM由来の生成物の準備は`npm run start`の起動時に一度だけ実行され、サーバを起動したままにするとOSM抽出をいつまで経っても取り直さない。さらに取得の契機が生成物の再生成に従属しており、生成物が新しければ抽出だけ古くても取得されない。起動しっぱなしの本番サーバでも、前回取得から30日で新しいOSM抽出を取り込めるようにする。

## What Changes

- OSM抽出の鮮度基準を、生成物の生成日時ではなく前回の取得時刻から30日に改める。取得物が無いか30日を超えたら、生成物の状態に関わらず取得し直す。
- 取得し直した抽出を使う生成物（地点索引・徒歩ネットワーク・トイレ情報）は作り直す。再利用の判定は版・入力のダイジェストに加え、封筒の`osmExtractAt`が現在の抽出の取得時刻と一致することを条件にし、`generatedAt`からの30日判定を廃止する。
- 稼働中のサーバが抽出の期限を検知し、子プロセスで生成物を準備する。成功したらHTTPサーバ（Next）だけを自動で入れ替え、失敗したら旧世代の生成物で配信を続けて後で再試行する。
- 起動時の準備に失敗したら配信を開始しない現行の挙動は維持する。
- 準備手順と失敗時の扱いを作業者向けドキュメントへ反映する。

## Capabilities

### New Capabilities

なし

### Modified Capabilities

- `osm-artifact-lifecycle`: OSM抽出の取得契機、生成物の再利用条件、稼働中のサーバによる更新、稼働中の更新に失敗したときの扱いを変更する。

## Impact

- コード: `scripts/lib/artifact-state.ts`、`scripts/prepare-data.ts`、`scripts/update-geocode-index.ts`、`scripts/update-walk-network.ts`、`scripts/update-toilets.ts`、起動ラッパー（新規）、`package.json`の`start`スクリプト。
- ドキュメント: `docs/how-to/prepare-data.md`。
- テスト: 抽出の取得契機、生成物の再利用条件、稼働中の更新と失敗時の再試行、起動失敗時の配信中止。
- API、データベーススキーマ、デプロイ構成（`compose.prod.yml`の単一コンテナと`data/state`ボリューム）は変更しない。
