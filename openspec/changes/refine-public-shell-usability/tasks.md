# Tasks

## 1. トイレ生成物に宿主種別を記録する

- [x] 1.1 宿主種別の分類と生成物の版3を固定するテストを `scripts/__tests__/toilet-extract.test.ts` と `src/lib/location/__tests__/toilet-artifact.test.ts` に書き、単独トイレ・公共施設（図書館、駅、公園を含む）・コンビニ・その他の宿主、`access`／`fee` を分類の根拠にしないこと、版2の生成物を拒否こと、版3の往復を確かめて失敗を確認する
- [x] 1.2 `scripts/lib/toilet-extract.ts` と `src/lib/location/toilet-artifact.ts` に宿主種別と分類を実装し、`TOILET_ARTIFACT_VERSION` を3へ上げる。抽出対象の規則（`toilets=no`、`toilets=separate`、アクセス除外）を変えず、上記の対象テストが通ることを確認する
- [x] 1.3 既存のトイレ生成物・準備処理のテストと固定データを版3へ合わせ、`DATA_STATE_DIR=.jest/state npx tsx scripts/prepare-data.ts` で `.jest/state/toilets.json` を再生成する。`version` が3で全件に `hostKind` があり、対象テストと `scripts/__tests__/prepare-data.test.ts` が通ることを確認する

## 2. トイレを対象施設に絞り、同じ施設を例外にする

- [x] 2.1 `src/lib/location/__tests__/nearby-toilets.test.ts` と `nearby-toilets-route.test.ts` に、対象外の施設のトイレを候補にせず次に近い対象施設を選ぶこと、車いす対応の選択でも同じ絞り込みが効くこと、目的地と同じ施設のトイレを種別にかかわらず追加すること、最寄り・対応と重複させないこと、OSM要素の無い地点では例外を使わないことのテストを書いて失敗を確認する
- [x] 2.2 `src/lib/location/nearby-toilets.ts` で対象種別の距離場を作り、`findNearbyToilets`／`resolveNearbyToilets`／`resolveRouteNearbyToilets` が任意のOSM要素を受け取れるようにする。同じ施設のトイレは `walkRoute` の距離と警告を含め、選択済みと同じ要素なら重複させず後ろへ加える。上記のテストが通ることを確認する
- [x] 2.3 `src/app/routes/page.tsx` は目的地のOSM要素（施設なら `result.facility?.osmElement`、OSM要素の目的地なら `result.osmElement`）を、場所詳細の `src/app/locations/location-detail/[id]/page.tsx` は `location.osmElement` を渡す。経路結果・場所詳細のページテストで同じ施設の例外が表示され、要素を渡さないPDF・MCPの経路には一般の絞り込みだけが効くことを確認する

## 3. 経路結果のトイレを場所ごとに折りたたむ

- [x] 3.1 `src/components/features/__tests__/RouteSearchResults.nearby-toilets.test.tsx` に、場所ごとのグループが初期状態で閉じた `details`／`summary` になり、場所の小見出しが `h3` のまま `summary` の中にあり、トイレ一覧が `collapse-content` の中に入り、`h2`／`h3`／`h4` の階層・読み上げ名・出典の位置が保たれることを固定する。ハッシュの初期表示、`hashchange`、同じハッシュへの再クリックで対象が開き、ハッシュの無い初期表示では閉じたままであることを確かめて失敗を確認する
- [x] 3.2 `RouteNearbyToiletSection.tsx` のグループをネイティブの `details`／`summary` とDaisyUIの `collapse` に置き換え、IDは既存のグループIDを保つ。ハッシュ・`hashchange`・`#route-toilet-` で始まるリンクのクリックを拾うクライアント部品を足し、一覧の描画はサーバのままにする。上記のテストとキーボード操作のテストが通ることを確認する

## 4. 経路図の色と関連する行の間隔を直す

- [x] 4.1 `src/components/features/__tests__/IntegratedRouteDisplay.test.tsx` の旧色の固定を、バス区間の線・停留所の丸・路線名が `accent`、徒歩と乗換の線・丸が `primary` で、`secondary` と `secondary-content` を線・丸・路線名に使わないことへ更新する。あわせて経路結果のスコープでルビの行高を下げるCSS規則、地点名の下のトイレリンクの `mt-1` が無いこと、徒歩リンクと距離の間隔が詰まっていることにテストを書き、失敗を確認する
- [x] 4.2 `IntegratedRouteDisplay.tsx` の区間線・丸・路線名を役割の分かる名前に整理して色を置き換え、トイレリンクと徒歩リンクの余白を詰める。`src/app/globals.css` に経路結果だけを対象にしたルビ行高の規則を入れ、上記のテストと既存の経路結果テストが通ることを確認する
- [x] 4.3 現在のソースから起動した画面をヘッドレスChromiumで開き、320／390 CSS px、ライト/ダーク、ルビON/OFFで、地点名とトイレリンク、徒歩リンクと距離が別行のままであること、ルビの注釈が前後の行に重ならないこと、線と丸のコントラストが3:1以上であることを計測する。重なりが出るときは行高を上げる方向で調整し、同じ行へまとめない。調整後も対象テストが通ることを確認する

## 5. バッジのルビとルビOFF時の操作要素を直す

- [x] 5.1 `src/app/__tests__/ruby-accessibility-contract.test.ts` に、`.badge rt` が上方向の `top` を持ち、`rt` に `margin` が無く、バッジの高さを自動にする規則が無く、`.btn:has(ruby)` と `.tab:has(ruby)` の上方向のpaddingが `html:not([data-ruby="off"])` に限定されていることを検査するテストを追加して失敗を確認する
- [x] 5.2 `src/app/globals.css` の `.badge rt` に上方向の `top`（初期値 `-0.75em` 程度）を足し、ボタンとタブのpadding-top補正をルビONのときだけに限定する。バッジの高さ、padding、`rt` の `margin`、既存のルビOFF規則は変えず、上記のテストと既存のルビのテストが通ることを確認する
- [x] 5.3 ヘッドレスChromiumで、ライト/ダーク、ルビON/OFF、バッジの大きさ違い、16pxの基底文字と200%拡大を計測し、注釈の矩形が自身のバッジの背景と縁に交差しないこと、基底文字がバッジの内側にあること、バッジの高さがルビOFFと同じであること、ルビOFFのボタンとタブの文字が上下中央にあることを確かめる。上へ逃がした注釈が直前の内容と重なるときはバッジ行の外側の余白で調整し、`top` の値を確定する。確定後も対象テストが通ることを確認する

## 6. トップの注意書きをカードにし、運行情報リンクを先頭にする

- [x] 6.1 `src/app/__tests__/page.test.tsx` と `SiteNotice` のテストに、検索フォーム直下の注意書きがカードになり、カードの先頭に「最新の運行情報はこちら【千代田区公式】」があり、その下に4行が既存の順で並び、カードの外に同じリンクが重複しないことを固定するテストを書いて失敗を確認する
- [x] 6.2 `SiteNotice.tsx` を `card card-border` と `card-body` のカードにし、運行情報リンクをカードの先頭へ移す。`HomeRouteForm.tsx` の個別のリンク段落を除き、リンクの新しいタブ・`rel`・メールリンクの扱いを保つ。上記のテストと既存のトップページのテストが通ることを確認する

## 7. ヘッダを常時表示し、フラグメント位置をヘッダの下へ収める

- [x] 7.1 `src/components/layouts/__tests__/SidebarLayout.test.tsx` とCSS契約のテストに、ヘッダが `sticky` で上端に固定され、共通シェル内で重なりの順序を持ち、`html` の `scroll-padding-top` がヘッダ高のCSS変数を使い、`ResizeObserver` と初回計測で `--site-header-height` を更新して監視を解除すること、1024 CSS px以上のサイドバーとその項目の `sticky` の `top` が同じ変数を使うことのテストを書いて失敗を確認する
- [x] 7.2 `SidebarLayout.tsx` にヘッダの固定、ヘッダ高の計測とCSS変数への反映を実装し、`globals.css` に `scroll-padding-top`、サイドバーの追従位置を追加する。既存のサイドバーの面をグリッド全高に伸ばす規則を保ち、上記のテストが通ることを確認する
- [x] 7.3 ヘッドレスChromiumではじめての方への目次から章へ移動し、幅を狭めてヘッダを折り返した後にも見出しの全体がヘッダの下に表示されること、スクロール中もヘッダのサイト案内・ルビ切替・テーマ切替が見えること、1024 CSS px以上でサイドバーがヘッダに重ならないことを確認する

## 8. ロール案内カードのアイコンをタイトル行に移す

- [x] 8.1 `src/components/discussion/__tests__/DiscussionRoleCard.test.tsx` と `DiscussionTabLayout.test.tsx` に、alertの直下が本文を包む1つの子で、アイコンが本文の左の列ではなく見出し行の中にあり、アイコンが支援技術から隠され、`role="status"` とロールごとの文言が保たれ、本文が折り返せる構造であることのテストを書いて失敗を確認する
- [x] 8.2 見出し行と箇条書きの枠を持つ共通の表示部品を `DiscussionRoleCard.tsx` に寄せ、`DiscussionRoleCard` と `DiscussionTabLayout.tsx` の両方で使う。画面ごとの権限文言は変えず、上記のテストが通ることを確認する
- [x] 8.3 ヘッドレスChromiumで320 CSS px幅の会話画面と管理画面を開き、ロール案内カードの見出しと箇条書きが欠けず、ページ全体が横スクロールしないこと、アイコンが本文の幅を狭める列を作っていないことを確認する

## 9. 統合確認

- [x] 9.1 `npm run typecheck`、`npm run lint`、`npm test` を実行し、版3の生成物を使うテストを含めて通ることを確認する
- [x] 9.2 現在のソースから起動した画面をヘッドレスChromiumで確認し、経路結果のタイムラインからトイレのグループを開いたときに、開いた場所の見出しが固定ヘッダに隠れず読めることを確かめる。あわせて幅320／390／1024 CSS px、ライト/ダーク、ルビON/OFFで、変更した画面に横スクロール・文字の重なり・操作の見えなくなる箇所がないことを確認する
- [x] 9.3 `openspec validate refine-public-shell-usability --strict` と `openspec status --change refine-public-shell-usability` を実行し、仕様の検証が通り、全タスクの完了が反映されることを確認する

## Workflow follow-up

- 実装とレビューが終わったら、変更をアーカイブして仕様へ反映する。
