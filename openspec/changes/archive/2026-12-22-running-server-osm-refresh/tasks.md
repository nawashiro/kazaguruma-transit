# Tasks

## 1. 鮮度の基準を取得時刻へ移す

- [x] 1.1 `artifactReuseDecision`の再利用条件を、版一致・入力digest一致・封筒の`osmExtractAt`が現在の抽出の取得時刻と一致するの3条件に変えるテストを先に`scripts/__tests__/artifact-state.test.ts`へ書き、`generatedAt`からの30日判定を外す。REDを確認した後、`scripts/lib/artifact-state.ts`と`scripts/update-geocode-index.ts`の書き込み判定を直し、`npm run test:unit -- scripts/__tests__/artifact-state.test.ts scripts/__tests__/update-geocode-index.test.ts`が通ることを確かめる。
- [x] 1.2 `prepare-data`が生成物の判定より先に抽出の取得時刻を確定し、取得物が無いか取得から30日を超えたら生成物の状態に関係なく取得し直すテストを先に`scripts/__tests__/prepare-data.test.ts`へ書く。30日ちょうどは再利用する境界、古い抽出と新しい生成物の組み合わせ、取得失敗で配信を始めない起動時挙動を確かめ、実装後に`npm run test:unit -- scripts/__tests__/prepare-data.test.ts`が通ることを確かめる。
- [x] 1.3 取得し直した抽出に切り替わったとき、地点索引・徒歩ネットワーク・トイレ情報がそれぞれ封筒の`osmExtractAt`の不一致で作り直され、生成途中で失敗した次の実行は取得をやり直さず再生成へ進むテストを先に書く。REDを確認した後、`scripts/prepare-data.ts`と各更新スクリプトを実装し、`npm run test:unit -- scripts/__tests__/prepare-data.test.ts scripts/__tests__/update-geocode-index.cli.test.ts scripts/__tests__/update-walk-network.cli.test.ts scripts/__tests__/walk-network-build.test.ts scripts/__tests__/toilet-extract.test.ts`が通ることを確かめる。
- [x] 1.4 `docs/how-to/prepare-data.md`の「作り直す契機」と「取得物のキャッシュ」を、取得時刻を基準にした取得契機と`osmExtractAt`による再利用条件へ合わせ、`npm run prepare-data`の説明がタスク1.1〜1.3のテストと一致することを読み返して確かめる。

## 2. 稼働中の更新とNext入れ替え

- [x] 2.1 起動ラッパーの期限計算・待機・子プロセス管理をテスト可能な関数へ分け、偽の時計と子プロセスで「起動時の準備失敗でNextを起動せず非ゼロ終了」「取得から30日超で子プロセスが準備を実行」「準備成功で古いNextを止めて新しいNextを起動」「準備失敗で古いNextを残して再試行」「SIGTERM/SIGINTをNextへ転送」「Nextの終了状態を引き継ぐ」を先に`scripts/__tests__/start-server.test.ts`へ書く。`npm run test:unit -- scripts/__tests__/start-server.test.ts`がREDであることを確かめる。
- [x] 2.2 `scripts/start-server.ts`を実装し、`package.json`の`start`から呼ぶ。30日を`setTimeout`の上限以下に分割して待ち、目覚めるたびにPBFのmtimeと現在時刻から期限を計算し直し、失敗時は一定間隔で再試行する。偽のNextコマンドを使うCLIテストで起動・入れ替え・シグナル転送・終了コードを確かめ、`npm run test:unit -- scripts/__tests__/start-server.test.ts`と`npm run typecheck`が通ることを確かめる。
- [x] 2.3 `docs/how-to/prepare-data.md`の「失敗したとき」と「本番コンテナ」に、稼働中の更新、成功後の自動入れ替え、失敗時に更新前の生成物で配信を続けて再試行すること、起動時の失敗では配信を始めないことを記述し、記述がタスク2.1〜2.2のテストと一致することを確かめる。

## 3. 統合確認

- [x] 3.1 起動ラッパー・準備処理・再利用判定を通したテストをまとめて実行し、`npm run test:unit -- scripts/__tests__/artifact-state.test.ts scripts/__tests__/prepare-data.test.ts scripts/__tests__/update-geocode-index.test.ts scripts/__tests__/update-geocode-index.cli.test.ts scripts/__tests__/update-walk-network.cli.test.ts scripts/__tests__/walk-network-build.test.ts scripts/__tests__/toilet-extract.test.ts scripts/__tests__/start-server.test.ts`と`npm run typecheck`が通ることを確かめる。

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result.
