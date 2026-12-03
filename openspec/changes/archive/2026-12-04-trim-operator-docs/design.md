# Design

## Context

`docs/how-to/`の9本は812行。内訳は、運用者が打つコマンドが約120行、判断が約180行、残りの約500行がコードと`openspec/specs/`の写しである。写しのうち、生成物の件数は施設を追加するたびに手で直される（`b48ea753`）。写しのうち、生成物の再利用条件は`osm-artifact-lifecycle`仕様と`scripts/lib/artifact-state.ts`が既定値を一つだけ持つ。

制約は次のとおり。

- `__tests__/app-config-contract.test.ts`は`docs/how-to/analytics.md`を公開境界の検査対象として読む。このファイルは削除も改名もしない。
- `docs/reference/releases/2.3.0.md`は`docs/how-to/separate-osm-history.md`へリンクする。リンク先を消すなら同時に直す。
- `openspec/specs/`に`documentation-governance`は存在しない。`2026-10-27-modernize-documentation`が作った仕様は`openspec/changes/archive/`にだけ残り、現行の正本へ同期されていない。
- 文書は`.dockerignore`の`*.md`でビルド文脈から外れる。文書の変更は本番イメージに影響しない。

## Goals / Non-Goals

**Goals:**

- 運用者が開く必要のないパスを、how-toから消す。
- 同じ事実を、コード・仕様・文書の三箇所に置かない状態にする。
- 実行する順に読める短い手順にする。

**Non-Goals:**

- `docs/explanation/`の3本を変えない。設計意図は写しではなく説明であり、削っても運用は変わらない。
- `docs/reference/releases/`を退避しない。タグと重複するが、リンクの是非はこの変更で決めない。
- `docs/reference/writing-style.md`の規範を適用しない。20語・25語の上限は現行文書に合わず、規範として運用されていない。
- 画面の文言と`content/guides/`の案内文を変えない。

## Decisions

### D1. 消す単位を「ファイル」ではなく「事実の種類」にする

4種類の事実をhow-toから消す。入力ファイルの列挙、スキーマと内部挙動、設計理由、繰り返される注意書き。

却下案は「行数が少ない文書を統合する」。統合は行数を減らすが、`prepare-data.md`と`update-geocode-index.md`が持つ同じ再利用条件は、統合しても消えず移るだけである。事実の種類で消せば、統合の是非と独立に決まる。

### D2. 生成物の再利用条件は仕様へ一本化し、how-toには契機だけ書く

`prepare-data.md`の4項目、`update-geocode-index.md`の`inputsDigest`の作り方、`update-walk-network.md`の`version`の説明を消す。代わりに「施設を追加したら作り直す」という契機だけを残す。

却下案は「条件表を一箇所にまとめて残す」。まとめても写しであり、`osm-artifact-lifecycle`仕様と同じ内容になる。条件は運用者が判定しない。起動の準備が判定する。運用者が知る必要があるのは、何をしたら作り直すかだけである。

### D3. 件数は書かず、ずれたときの当たり先を書く

`update-location-data.md`の11項目の件数表を消し、`node -e`の1行と「カテゴリ語彙の追加・削除はビルドを失敗させる」という判断だけ残す。

却下案は「件数の確認コマンドだけ残し、期待値を消す」。コマンドは残す。期待値は正本が持たない値であり、書けば必ず腐る。ずれの原因を切り分ける手順（公開データセット・OSM・目録のどれが変わったか）はコードが言えないので残す。

### D4. `separate-osm-history.md`は削除し、`2.3.0.md`のリンクを直す

実施済みの履歴書き換えであり、再実行は破壊的で、前提（`git-filter-repo`、force push）も現在は満たさない。同じ内容はタグ`v2.3.0`の注記と`docs/reference/releases/2.3.0.md`の「公開後の変更」に残る。

却下案は「冒頭に『実施済み』と書いて残す」。残せば、次に読む者は作業が残っていると読む。`documentation-governance`の「入口のない文書を置かない」に反する。

### D5. `discussion.md`は削除せず30行に縮める

kind番号、タグ名、権限表は`src`の写しであり、`external-docs/discussion/`のNIP原文と重複する。一方で「`discussion.enabled`と掲載一覧naddrの両方が必要」「必須設定が欠けると有効化しない」はコードから読み取りにくい運用の条件であり、残す価値がある。

却下案は「`docs/reference/discussion.md`を削除する」。削除すると、意見交換を有効にする条件が仕様にも文書にも無くなる。`openspec/specs/`に意見交換のcapabilityが存在しないため、行き先が消える。

### D6. `documentation-governance`を新設し、過去の仕様の抜けを埋める

`2026-10-27-modernize-documentation`の仕様は`openspec/changes/archive/`にだけあり、現行`openspec/specs/`に無い。今回の要件（コードが言えないことだけを書く、一つの事実を一つの正本に置く、入口のない文書を置かない）を加えて新設する。

却下案は「`skip_specs: true`で文書だけの変更として扱う」。今回の変更は運用者への指示の与え方を変える。次に文書を足す者が同じ膨張を繰り返さないよう、要件として残す必要がある。

## Risks / Trade-offs

- [削りすぎて、失敗したときの当たり先が分からなくなる] → 残す基準を「気づかないまま失敗する条件」に固定し、各文書に一つは失敗時の行を残す。`docker-setup.md`の「起動に失敗したら配信を始めない」、`update-geocode-index.md`の「索引を作り直す契機」が該当する。
- [`update-location-data.md`の件数を消すと、意図しない減少に気づけない] → ビルドが警告する条件（カテゴリterm未参照、写真取得失敗）は残す。警告が出ない減少は、公開データセット側の変更であり、正本の話である。
- [`separate-osm-history.md`を消すと、`v2.3.0`のタグ書き換えの経緯を追えない] → `2.3.0.md`の「公開後の変更」とgitの履歴に残る。この変更の`proposal.md`にも理由を書く。
- [`analytics.md`は検査対象なので、削る範囲を誤ると品質ゲートが落ちる] → 測定IDを`app-config.json`へ書く記述と、`NEXT_PUBLIC_`を使わない記述は残す。検査は`NEXT_PUBLIC_`の不在だけを見るため、記述を残せば通る。

## Migration Plan

1. `docs/how-to/`の9本を書き換える。`analytics.md`は最後に回し、検査を通してから確定する。
2. `docs/reference/discussion.md`を縮める。
3. `separate-osm-history.md`を削除し、`docs/reference/releases/2.3.0.md`のリンクを`prepare-data.md`へ向け直す。
4. READMEの入口表から削除した文書の行を消し、説明を現在の行数に合わせる。
5. `npm run lint`と`npx tsc --noEmit --incremental false`を実行し、`docs/how-to/analytics.md`を読む検査が通ることを確認する。
6. ロールバックは`git revert`で足りる。文書だけの変更であり、データとイメージに影響しない。
