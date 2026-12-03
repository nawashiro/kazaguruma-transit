# Tasks

## 1. 運用者が触るファイルだけを残す

- [x] 1.1 `docs/how-to/license-page.md`を7行へ書き換える。`package.json`と`public/licenses/dependencies.json`の記述を消し、`src/lib/license/openDataLicenses.json`の編集と`/license`での確認だけを残す。`grep -c 'dependencies.json\|package.json' docs/how-to/license-page.md`が0になることを確かめる
- [x] 1.2 `docs/how-to/docker-setup.md`を70行へ書き換える。Dockerfileがschemaを配置する話（現行5行目）を消す。`sqlitePath`の指定、起動のたびに交通DBを捨てる、`restart: unless-stopped`が失敗を繰り返す、`--pull --no-cache`でベースイメージを取り直す、の4点は残す。`grep -c 'Dockerfileは依存導入前にschema' docs/how-to/docker-setup.md`が0、`grep -c 'sqlitePath' docs/how-to/docker-setup.md`が1になることを確かめる

## 2. OSM由来の生成物の手順を仕様へ委ねる

- [x] 2.1 `docs/how-to/prepare-data.md`を45行へ書き換える。封筒の4項目（現行32行目と34行目）と「生成物の中身」の節（62〜65行目）を消し、`npm run prepare-data -- --force`、`DATA_STATE_DIR`、初回のOSM抽出取得、失敗時に配信を始めないこと、施設を足したら作り直すことを残す。`grep -c 'inputsDigest\|封筒' docs/how-to/prepare-data.md`が0になることを確かめる
- [x] 2.2 `docs/how-to/update-geocode-index.md`を40行へ書き換える。索引スキーマの箇条書き（`boundary`・`names`・`blocks`など）、OSM要素の決定手順、`/api/geocode`の500応答の説明を消す。更新手順、キャッシュの消し方、作り直す契機、出典の表を残す。`grep -c '^- `' docs/how-to/update-geocode-index.md`が0になることを確かめる
- [x] 2.3 `docs/how-to/update-walk-network.md`を40行へ書き換える。スキーマの箇条書き（`nodes`・`edges`・`steps`・`steep`）、`highway`14種の一覧、設計理由4段落を消す。手順、キャッシュ、階段と勾配8%超の坂が何を警告するかだけ残す。`grep -c '^- `nodes`\|^- `edges`\|^- `steps`\|^- `steep`' docs/how-to/update-walk-network.md`が0、`grep -c 'highway=' docs/how-to/update-walk-network.md`が0になることを確かめる

## 3. 生成物と目録の手順を削る

- [x] 3.1 `docs/how-to/update-location-data.md`を35行へ書き換える。取得元の全列挙、件数11項目、写真取得の再試行仕様、キャッシュヘッダの確認を消す。`npm run build`、件数がずれたときの切り分け、警告で止まらない欠落とビルドが失敗する条件だけ残す。`grep -c 'Retry-After\|Cache-Control\|sharp' docs/how-to/update-location-data.md`が0になることを確かめる
- [x] 3.2 `docs/how-to/update-destinations.md`を35行へ書き換える。ビルド失敗条件の6項目の列挙を「ビルドが失敗する」の一文に畳む。「カテゴリ名を目録へ書かない」という判断は残す。`grep -c '公開グラフにない\|座標が不正' docs/how-to/update-destinations.md`が0、`grep -c 'gif-poi' docs/how-to/update-destinations.md`が1以下になることを確かめる
- [x] 3.3 `docs/how-to/analytics.md`を70行へ書き換える。実装ファイル5件の列挙とイベント表を消し、`openspec/specs/usage-measurement/spec.md`を指す。GA4管理画面の手順、`?owner=1`、DebugViewの確認、月次の見方を残す。`grep -c 'NEXT_PUBLIC_' docs/how-to/analytics.md`が0のままであること（`__tests__/app-config-contract.test.ts`が不在を要求する）、`grep -c 'gaMeasurementId' docs/how-to/analytics.md`が1以上であることを確かめ、`npm run lint`と`npx tsc --noEmit --incremental false`を通す

## 4. 実施済みの手順と参照を片付ける

- [x] 4.1 `docs/how-to/separate-osm-history.md`を削除する。`docs/reference/releases/2.3.0.md`の40行目のリンクを外し、「履歴からは既に除いてある。生成物は[OSM由来の生成物の準備](../how-to/prepare-data.md)が作る」と書き直す。`grep -rn 'separate-osm-history' --include='*.md' . --exclude-dir=node_modules --exclude-dir=.git`が0になることを確かめる
- [x] 4.2 `docs/reference/discussion.md`を30行へ書き換える。kind番号、タグ名、権限表を消し、NIP原文へのリンク、`discussion.enabled`と掲載一覧naddrの両方が要る有効化条件、モデレーター申請の入口を残す。`grep -c 'kind:' docs/reference/discussion.md`が0になることを確かめる
- [x] 4.3 READMEの入口表と本文を、現在の文書に合わせる。削除した文書の行が元から無いこと、残した文書の説明が現在の内容と合うことを確かめる。`grep -c 'separate-osm-history' README.md`が0、`grep -oE '\((docs/[^)]+)\)' README.md | tr -d '()' | xargs -I{} test -f {}`が成功することを確かめる

## 5. 変更の記録

- [x] 5.1 変更後の行数を数え、`proposal.md`の目標行数と食い違えば食い違った方に合わせて`proposal.md`を直す。`wc -l docs/how-to/*.md docs/reference/discussion.md | tail -1`が380以下になることを確かめる
- [x] 5.2 削除した事実の行き先を一つずつ確かめる。再利用条件は`openspec/specs/osm-artifact-lifecycle/spec.md`、イベントの定義は`openspec/specs/usage-measurement/spec.md`、帰属は`openspec/specs/location-search/spec.md`の「索引の出典表示」と`openspec/specs/walk-network/spec.md`にあることを`grep`で確認し、無ければ残す側の文書に戻す

## Workflow follow-up

- レビュー後に`openspec archive trim-operator-docs`を実行し、`documentation-governance`を現行`openspec/specs/`へ同期する。
- アーカイブ後に`openspec list --specs`で`documentation-governance`が現れることを確かめる。
