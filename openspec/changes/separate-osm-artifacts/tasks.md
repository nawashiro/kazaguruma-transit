# Tasks

## 1. 生成物の封筒と再利用判定

- [x] 1.1 `scripts/lib/artifact-state.ts`を新設し、封筒（`version`、`generatedAt`、`osmExtractAt`、`inputsDigest`）の読み書きと、再利用条件（ファイルの有無、`version`の一致、30日以内、入力の一致）の判定を書く。`scripts/__tests__/artifact-state.test.ts`へ、条件を1つずつ崩したときに再利用しないテスト、すべて満たすときに再利用するテスト、封筒が欠けた生成物を再利用しないテストを先に書き、REDを確認してから実装する。
- [x] 1.2 入力のダイジェストを、交通DBの停留所と場所artifactの地点から作る関数として同ファイルへ置く。`scripts/__tests__/artifact-state.test.ts`へ、同じ入力で同じ値になるテスト、停留所が1件増えたときに変わるテスト、場所artifactを読めないときに変わるテストを先に書き、REDを確認してから実装する。
- [x] 1.3 `data/state/`の置き場所を`DATA_STATE_DIR`で解決する関数を書き、既定を`data/state`、取得物を`<state>/cache`とする。`scripts/__tests__/artifact-state.test.ts`へ、既定値のテスト、相対パスと絶対パスの両方を受けるテストを先に書き、REDを確認してから実装する。`.gitignore`と`.dockerignore`へ`data/state/`を足し、`git status`で新規ファイルが出ないことを確認する。

## 2. 取得物のキャッシュ

- [x] 2.1 `scripts/update-geocode-index.ts`の`ensureOsmPbf`の再利用期間を24時間から30日へ変え、`osmExtractAt`を返す。`scripts/__tests__/update-geocode-index.test.ts`へ、30日以内は取得しないテスト、30日を超えたら取得するテストを先に書き、REDを確認してから実装する。
- [x] 2.2 位置参照情報のZIPを`<state>/cache`へ保存し、30日以内なら再利用する関数を足す。`scripts/__tests__/update-geocode-index.test.ts`へ、キャッシュが新しいときに取得しないテスト、古いときに取得するテストを先に書き、REDを確認してから実装する。キャッシュが使われたことを報告に含める。

## 3. 地点索引の生成

- [x] 3.1 `src/lib/location/geocode-index.ts`の`GEOCODE_INDEX_VERSION`を2にし、`parseGeocodeIndex`が封筒の4項目を必須として読むようにする。`src/lib/location/__tests__/geocode-index.test.ts`へ、封筒を持つ索引を受け付けるテスト、`version`が1の索引を拒否するテスト、`inputsDigest`がない索引を拒否するテストを先に書き、REDを確認してから実装する。
- [x] 3.2 `serializeGeocodeIndex`が封筒を先頭に書き、`generatedAt`の差だけでは索引の内容が変わらないことを、`src/lib/location/__tests__/geocode-index.test.ts`へ先に書いてから実装する。
- [x] 3.3 `scripts/update-geocode-index.ts`の`updateGeocodeIndex`を、封筒の生成と`<state>`への書き出しに対応させる。`scripts/__tests__/update-geocode-index.cli.test.ts`へ、生成物が`<state>`へ出るテスト、索引作成の失敗で非ゼロ終了するテストを先に書き、REDを確認してから実装する。既定の出力先を`data/geocode-index.json`から`<state>/geocode-index.json`へ変え、`docs/how-to/update-geocode-index.md`の手順と確認コマンドを新しいパスへ直す。

## 4. 徒歩ネットワークの生成

- [x] 4.1 `src/lib/transit/walk-network.ts`の`WALK_NETWORK_VERSION`を3にし、`WalkNetworkArtifact`の封筒4項目を必須として`parseWalkNetwork`で読む。`src/lib/transit/__tests__/walk-network.test.ts`へ、封筒を持つartifactを受け付けるテスト、封筒がないartifactを拒否するテスト、`version`が2のartifactを拒否するテストを先に書き、REDを確認してから実装する。
- [x] 4.2 `serializeWalkNetwork`が封筒を先頭に書き出すことを、`src/lib/transit/__tests__/walk-network.test.ts`へ先に書いてから実装する。`src/lib/transit/test-support/walk-network-fixture.ts`のfixtureへ封筒を足し、`npm run test:unit -- walk-network`が通ることを確認する。
- [x] 4.3 `scripts/lib/walk-network-build.ts`の`buildWalkNetworkArtifact`が封筒を受け取って書き出すようにし、`walkNetworkDigest`が封筒を除いた内容で変わることを`scripts/__tests__/walk-network-build.test.ts`へ先に書いてから実装する。
- [x] 4.4 `scripts/update-walk-network.ts`の`updateWalkNetwork`を`<state>`への書き出しに対応させ、取得物の日時を封筒へ渡す。`scripts/__tests__/update-walk-network.cli.test.ts`へ、生成物が`<state>`へ出るテスト、取得に失敗したときに書き出さないテストを先に書き、REDを確認してから実装する。`docs/how-to/update-walk-network.md`の手順と確認コマンドを新しいパスへ直し、artifactの版を3へ直す。

## 5. 生成の入口

- [x] 5.1 `scripts/prepare-data.ts`を新設し、徒歩ネットワークと地点索引を、再利用条件に従って順に生成する。索引を先に作り、徒歩ネットワークが索引の町字を読む順序を守る。`scripts/__tests__/prepare-data.test.ts`へ、条件を満たす生成物を飛ばすテスト、片方だけ古いときだけ作り直すテスト、索引の失敗で徒歩ネットワークへ進まないテスト、`--force`で両方作り直すテストを先に書き、REDを確認してから実装する。
- [x] 5.2 `package.json`へ`prepare-data`を足し、`predev`、`prestart`、`pretest`から呼ぶ。`osm-pbf-parser`をdependenciesへ移す。`__tests__/dependency-security.test.ts`を含む既存テストが通ることと、`npm pkg get scripts.prepare-data`が値を返すことを確認する。`scripts/__tests__/transit-lifecycle-commands.test.ts`へ、起動のコマンド列に`prepare-data`が入るテストを先に書き、REDを確認してから実装する。
- [x] 5.3 起動時の準備が失敗したときに`next start`へ進まないことを、`scripts/__tests__/transit-lifecycle-commands.test.ts`へ先に書いてから実装する。失敗の理由に取得元を含めることも同じテストで確認する。

## 6. 実行時と設定の追従

- [x] 6.1 `src/app/api/geocode/route.ts`の索引のパスを`DATA_STATE_DIR`から解決するようにし、`src/app/api/__tests__/geocode-route.test.ts`で索引のパスが`<state>`由来になることをテストしてから実装する。
- [x] 6.2 `docs/how-to/docker-setup.md`と`README.md`へ、初回準備として`npm run prepare-data`を足し、`data/state/`がGit管理外であることを書く。`openspec/changes/route-slope-warning`の前提をv4へ読み替える必要があることを、`## Workflow follow-up`ではなく本文の注意として書く。
- [x] 6.3 `compose.prod.yml`の`app`へ`data/state`の名前付きボリュームを足し、`docker compose -f compose.prod.yml config`が通り、`volumes`に名前付きボリュームが出ることを確認する。
- [x] 6.4 `docs/how-to/update-location-data.md`と`docs/how-to/update-destinations.md`の`data/walk-network.json`の記述を`data/state/walk-network.json`へ直し、参照先の説明が実際の生成物と一致することを`npm run prepare-data`の出力と照らして確認する。

## 7. テストとCIの前提

- [x] 7.1 `scripts/global-setup.ts`で、`DATA_STATE_DIR`を`.jest/state`に固定してからサーバを起動するようにする。`npm test`が生成物の無い状態から完結することを、`data/state/`と`.jest/state/`を消して実行して確認する。
- [x] 7.2 `.github/workflows/quality-gate.yml`へ`data/state/cache`の`actions/cache`を足し、`npm test`の前に`prepare-data`が走ることをログで確認する。取得に失敗したときにジョブが失敗することを、ステップの`continue-on-error`が無いことで確認する。
- [x] 7.3 `__tests__/artifact-tracking.contract.test.ts`を新設し、`git ls-files`に`data/walk-network.json`と`data/geocode-index.json`が出ないこと、`.gitignore`と`.dockerignore`に`data/state/`が入っていることを検査する。ファイルを一時的に`git add -f`して検査が落ちることを確認してから戻す。

## 8. 履歴の分離

- [x] 8.1 `docs/how-to/separate-osm-history.md`を新設し、`git bundle`での退避、`uvx git-filter-repo`の実行、タグ`v2.3.0`の書き換え、force push、作業者への再クローン依頼を手順として書く。実行前の確認として、`git log --all -- data/walk-network.json data/geocode-index.json`の件数を記録する手順を入れる。
- [x] 8.2 追跡から2ファイルを外すコミットを作り、`npm run prepare-data`後に`data/state/`だけが生成され、`git status`が汚れないことを確認する。
- [x] 8.3 clone上で手順を一度通し、`git filter-repo`の後に`git log --all -- data/walk-network.json data/geocode-index.json`が空になり、`git count-objects -vH`の`size-pack`が減ることを確認する。

## 9. 統合確認

- [x] 9.1 `npm run test`、`npx tsc --noEmit --incremental false`、`npm run lint`を通す。
- [x] 9.2 `data/state/`を消した状態から`npm run start`を実行し、索引と徒歩ネットワークが生成され、地点検索と経路検索が応答することを確認する。続けてもう一度`npm run start`を実行し、生成が走らないことをログで確認する。
- [x] 9.3 `npm run start`の直後に`/api/transit`と`/api/geocode`へ問い合わせ、`walkMeters`を含む応答が返ることを確認する。

## Workflow follow-up

- プロジェクトのレビュー要件を満たした後、変更をアーカイブする。
- `route-slope-warning`は、本変更のartifact v3と`prepare-data`の起動手順に合わせて`steep`をv4として書き直してから実装する。
- `chore: prepare v<版>`の際に`docs/reference/releases/`へ、生成物の置き場所の変更、履歴の書き換え、再クローンの必要性を書く。
