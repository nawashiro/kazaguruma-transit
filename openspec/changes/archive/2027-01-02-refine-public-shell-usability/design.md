# Design

## Context

公開シェルは Next.js の App Router と daisyUI で組まれ、ヘッダ・主ナビゲーションを `SidebarLayout` が持つ。トイレは準備処理が OSM 抽出から `toilets.json` を作り、実行時は徒歩ネットワーク上の距離から最寄り1件と車いす対応1件を選ぶ。現在の生成物は版2で、トイレが単独か宿主施設に紐づくかを記録していない。経路結果のトイレは場所ごとに小見出しと一覧を並べ、タイムラインの「トイレ」リンクがその場所のIDへ飛ぶ。ルビは共通の `globals.css` が `ruby { line-height: 2.5 }` と `rt { top: -0.3em }` を全画面へ適用し、バッジだけは注釈色を上書きしている。

対象のファイルと現在の契約は次のとおり。

- トイレ生成物: `scripts/lib/toilet-extract.ts`、`src/lib/location/toilet-artifact.ts`、`scripts/prepare-data.ts`
- トイレ選択: `src/lib/location/nearby-toilets.ts`、`src/lib/location/route-toilet-groups.ts`
- 経路結果: `src/components/features/IntegratedRouteDisplay.tsx`、`RouteNearbyToiletSection.tsx`、`NearbyToiletList.tsx`、`src/app/routes/page.tsx`
- 場所詳細: `src/app/locations/location-detail/[id]/page.tsx`
- 共通シェル: `src/components/layouts/SidebarLayout.tsx`、`src/app/globals.css`
- トップの注意書き: `src/components/features/HomeRouteForm.tsx`、`SiteNotice.tsx`
- 会話のロール案内: `src/components/discussion/DiscussionRoleCard.tsx`、`DiscussionTabLayout.tsx`
- ルビの契約: `src/app/__tests__/ruby-accessibility-contract.test.ts`

## Goals / Non-Goals

**Goals:**

- トイレの対象施設の規則を生成物と選択ロジックの両方で表し、Web・場所詳細・PDF・MCPで同じ対象集合を使う。
- 経路結果の場所ごとのトイレをネイティブの折りたたみにし、ハッシュ遷移とキーボード操作を両立する。
- 経路図の色、行間、バッジのルビ、注意書き、ヘッダ、ロール案内を、既存のテーマトークンと仕様の範囲で揃える。
- 変更を実装するときに、現在の振る舞いを固定しているテストを新しい契約へ置き換える。

**Non-Goals:**

- トイレの抽出対象の増減（`toilets=no`、`toilets=separate`、`access=private` の除外など）を変えない。
- 外部APIやPDF・MCPの入力契約を変えない。
- 主ナビゲーションの3項目、ロゴ、テーマの配色自体を作り直さない。
- 「関連する行」を同じ行にまとめない。依頼どおり別行のまま、垂直の間隔だけを詰める。
- 変更を複数のOpenSpecチェンジへ分割しない。

## Decisions

### 1. トイレ生成物に宿主種別を持たせ、選択時に絞る

`ToiletEntry` に `hostKind: "standalone" | "public" | "convenience" | "other"` を追加し、`TOILET_ARTIFACT_VERSION` を2から3へ上げる。宿主施設に紐づくトイレの `element` は現在と同じく宿主のOSM要素を指すため、同一施設の判定に別の宿主要素フィールドは要らない。単独トイレは `standalone` とし、宿主の種別は持たない。

宿主種別は抽出時の施設用途タグだけで決める。`toilets:access` や `fee`、宿主の `access` は使わない。既存の「`toilets=no`／`separate` を拾わない」「私的・利用不可のトイレを除く」規則は変えず、抽出対象になったすべてのトイレへ種別を付けて保存する。

分類は次の対応で固定し、複数のタグに当たるときは公共施設を優先する。

- 単独: `amenity=toilets`
- 公共施設: `amenity` が `townhall`、`library`、`community_centre`、`social_facility`、`hospital`、`clinic`、`police`、`fire_station`、または `office=government`、`leisure` が `sports_centre`、`park`、または `railway=station`／`public_transport=station`
- コンビニ: `shop=convenience`
- その他: 上記以外の宿主

絞り込みは抽出ではなく選択時に行う。抽出時に落とすと、目的地と同じ施設のトイレを後から選び直せなくなるためだ。`buildToiletIndex` は対象（`standalone`、`public`、`convenience`）だけを距離場の種にし、`findNearbyToilets` はその距離場から最寄りと車いす対応を選ぶ。これで最近傍が対象外でも、次に近い対象施設のトイレを選べる。

同じ施設の例外は、地点のOSM要素と、宿主に紐づくトイレの `element` が一致したときに適用する。対象種別の距離場とは別に、そのトイレの徒歩距離を `walkRoute` で求め、種別にかかわらず一覧へ加える。最寄り・車いす対応で既に選ばれたトイレと同じ要素なら重複させない。並びは既存の選択順の後ろに足す。

OSM要素を渡せる呼び出し元だけがこの例外を使う。経路結果は施設IDの目的地なら `result.facility?.osmElement`、OSM要素の目的地なら `result.osmElement` を渡す。場所詳細は `location.osmElement` を渡す。経路図の出発地・バス停、PDF、MCPは地点の要素を持たないため、対象種別の絞り込みだけが効く。仕様上、要素を特定できない地点に例外を適用しなくてよいことと対応させる。

徒歩経路を求められないトイレは距離を表示できないため対象にしない。直線距離で代用してはならない。これは既存の「徒歩距離を求められないトイレは選ばない」と同じ扱いである。

既存の `resolveNearbyToilets`／`resolveRouteNearbyToilets` は、呼び出し元が任意で地点のOSM要素を渡せるよう拡張する。要素を渡さない既存の呼び出しは変更なしで一般の絞り込みだけを受ける。

### 2. 経路結果のトイレはネイティブの `details` で折りたたむ

`buildRouteToiletDirectory` が作るグループID（`route-toilet-origin`、`route-toilet-stop-N`、`route-toilet-destination`）をそのまま `<details>` のIDに使う。各グループは `details`／`summary` とdaisyUIの `collapse` で組み、場所の小見出しを `summary` の中の `h3`、一覧を `collapse-content` の中に置く。`h2`（トイレの節）・`h3`（場所）・`h4`（トイレ名）の階層と `NearbyToiletList` の読み上げ名は維持する。出典は節の最後に一度のままとする。

折りたたみは初期状態で閉じる。ただしURLに該当グループのハッシュがある場合は、対象を開いてから見える位置へスクロールする。タイムラインのリンクを選んだときも開く。実装はトイレ節の周囲に小さなクライアント部品を置き、初期ハッシュ、`hashchange`、同一ハッシュへの再クリックを拾う。再クリックはハッシュが変わらず `hashchange` が飛ばない場合があるため、`#route-toilet-` で始まるリンクのクリックも処理する。一覧の描画はサーバのままにし、クライアント部品は `details` の開閉とリンク監視だけを持つ。ネイティブ要素なのでJavaScriptが無くても見出しへの移動と手動開閉はできる。

`details` の `open` 属性はReactの状態で制御せず、DOMの `open` を開くだけにして、利用者が閉じた後に再描画で開き直さないようにする。ハッシュが無い初期状態では閉じたままにする。

### 3. 経路図の色をテーマトークンで置き換える

`IntegratedRouteDisplay` の区間線と停留所の丸を、役割が分かる名前へ整理して次の対応にする。

- バス区間の線・停留所の丸・路線名: `accent`
- 徒歩区間と乗換の移動の線・丸: `primary`

具体的にはバス区間を `bg-accent`、徒歩区間を `bg-primary` とし、丸は `bg-accent border-accent`／`bg-primary border-primary`、路線名は `text-accent` にする。`secondary` と `secondary-content` は線・丸・路線名に使わない。ハードコードした色は入れず、テーマのトークンをそのまま使う。

コントラストはライトの地色 `#EEF4F1` に対して `accent` 4.99:1、`primary` 7.24:1、ダークの地色 `#12201C` に対して `accent` 9.00:1、`primary` 10.50:1で、どちらも3:1以上を満たす。ライトの `secondary` を線に使わないのは、地色とのコントラストが1.08:1しかないためである。

### 4. 行間は結果ページの範囲で詰める

`ruby { line-height: 2.5 }` は他の画面のルビの重なりを防ぐために残し、経路結果のタイムラインだけをスコープにしたクラスで `ruby` の行高を下げる。初期値は `2` とし、`280 CSS px`〜`320 CSS px` 幅、ルビON/OFF、ライト/ダークで注釈が前後の行に重ならないことを実測して確定する。重なりが出る場合は行高を戻す方向で調整し、行そのものを同じ行にまとめる解決は取らない。

合わせて、地点名の下のトイレリンクの `mt-1` を外し、徒歩リンクと距離の間の `gap-2` を `gap-1` に詰める。これらは別行のまま、行箱の高さと余白だけでまとまりを作る。階段・坂の警告は既存仕様どおり距離の次の行に置く。

### 5. バッジのルビは高さを変えず、`rt` の位置だけで逃がす

バッジの高さ・padding・`margin` は変えない。`.badge rt` の色指定は残し、同じ規則に上方向の `top` を追加する。現在の `-0.3em` では自身のバッジの上端に掛かるため、初期値を `-0.75em` 程度まで上へ逃がす。値は固定値として先に決めず、16pxの基底文字、ルビON、ライト/ダーク、バッジの大きさ違いで、注釈の矩形がバッジの背景と縁に交差しないことをヘッドレスChromiumの矩形計測で確認して詰める。基底文字はバッジの内側に残す。

`rt` に `margin` を足すと既存のアクセシビリティ契約テストと、ルビの間隔を `line-height` で取る方針に反するため使わない。`.badge:has(ruby)` の高さ自動化も復活させない。上へ逃がした注釈が直前の要素と重なる場合は、バッジ行の外側の余白で調整し、バッジ自体は変えない。

### 6. ルビOFFではボタン・タブの上方向補正を外す

`padding-top` の補正を `html:not([data-ruby="off"]) .btn:has(ruby)` と `html:not([data-ruby="off"]) .tab:has(ruby)` に限定する。ルビOFFでも `ruby` 要素は残るので、`:has(ruby)` だけで補正していると基底文字が下がったままになる。OFFではDaisyUIの既定の上下対称のpaddingに戻り、文字が上下中央になる。ルビONの見た目は変えず、再読み込みは要求しない。

### 7. 注意書きをカードにし、運行情報リンクを先頭に置く

`SiteNotice` 自体をカード（`card card-border` と `card-body`）にし、カードの先頭に「最新の運行情報はこちら【千代田区公式】」のリンクを移す。その下に既存の4行を同じ順で置く。`HomeRouteForm` に別にあった運行情報リンクの段落は削除し、検索フォームの直下にカードが1つだけ来るようにする。

見出しを増やさない。リンクは新しいタブ・`noopener noreferrer`、メールリンクは新しいタブを開かないという既存の契約を保つ。ルビも既存どおり付ける。

### 8. ヘッダを固定し、実測した高さをスクロール余白に反映する

`SidebarLayout` のヘッダを `sticky top-0` にし、共通シェル内で最も高い重なり順を持つようにする。ヘッダの高さは `ResizeObserver` と初回の `getBoundingClientRect` で測り、`document.documentElement` のCSS変数 `--site-header-height` にpxで書く。画面幅の変化、ヘッダ内の折り返し、ルビ・テーマ切替で高さが変わっても更新する。初回描画前に反映できるようレイアウト後のeffectから始め、古い監視は解除する。

`html` に `scroll-padding-top: calc(var(--site-header-height, 4rem) + 0.5rem)` を置く。ガイドの目次、経路結果のトイレリンク、その他のURLフラグメントは、ブラウザのアンカー移動だけでヘッダの下へ収まる。個々の見出しに `scroll-margin-top` を足して回る方法は取らない。ヘッダの高さを一箇所で測るほうが、画面幅や表示設定の変化へ追従しやすい。

1024 CSS px以上では、サイドの外枠と項目の `sticky` の `top` を同じCSS変数にし、ヘッダの下端から追従させる。サイドバーの面がグリッド行の全高に伸びる既存の契約は変えない。固定ヘッダの高さ分だけ画面の使える高さは減るが、ヘッダの常時表示を優先する。

### 9. ロール案内は共通の見た目に寄せる

`DiscussionRoleCard` と `DiscussionTabLayout` に重複している `alert` の見出し構造を、共通の表示部品に寄せる。alertの直下は本文全体を包む1つの子だけにし、その子の中の見出し行に `Info` を `shrink-0` で文字と並べる。アイコンをalertの直の子に置くと、DaisyUIのalertがアイコン用の列を作り、本文の幅を狭めてしまうためである。アイコンは `aria-hidden`、カードは `role="status"` を保つ。

ロールごとの権限文言は現在の画面ごとに違うため、共通部品は見出し行と箇条書きの枠だけを持ち、文言は呼び出し側に残す。本文には `min-w-0` と折り返しを付け、320 CSS pxで横スクロールを起こさない。`DiscussionRoleCard` を利用する管理画面と、`DiscussionTabLayout` の会話画面の両方で同じ構造を使うようにする。

## Risks / Trade-offs

- [公共施設の分類漏れ・誤分類] → 抽出では全トイレを落とさず宿主種別を付けるだけにする。分類関数を独立させ、施設タグの追加は生成物の再生成だけで済むようにする。分類の根拠に `access` や `fee` を使わない。
- [同一施設の例外が呼び出し元によって効かない] → 仕様どおり、OSM要素を特定できる経路結果と場所詳細だけに適用する。座標のみの目的地、PDF、MCPでは一般の絞り込みだけになることをテストと仕様で明示する。徒歩経路が求まらない場合は距離を捏造せず対象から外す。
- [経路結果の行高を下げてルビが重なる] → 経路結果のスコープに限定し、320 CSS px・200%拡大・ルビON/OFF・両テーマで矩形を確認する。重なるときは行高を上げ、同じ行への統合はしない。
- [バッジの注釈を上げると直前の行と重なる] → バッジ内の `rt` の位置だけで逃がし、バッジ行の外側の余白で調整する。バッジの高さと `rt` の `margin` は変えない。ルビOFFでは注釈が消えるのでバッジの高さは変わらない。
- [固定ヘッダがモバイルの表示領域を減らす] → 仕様上の選択として受け入れる。`scroll-padding-top` とサイドバーの追従位置を実測値に合わせ、隠れる操作を残さない。
- [CSSの幾何は単体テストでは確かめられない] → 単体テストはクラス・構造・CSS規則・イベント処理を固定し、実際の重なりとスクロール位置はヘッドレスChromiumで計測する。古いビルドが動いているポートではなく、現在のソースから起動した画面で確認する。

## Migration Plan

1. 生成物の版を3に上げたコードと生成処理を入れる。`prepare-data` は版の不一致でトイレ生成物だけを作り直し、既存のOSM抽出キャッシュを再利用できる。キャッシュが無い・古い場合は既存の取得規則で取り直す。
2. Webと場所詳細の呼び出しにOSM要素を渡す。PDF・MCPは既存の引数のまま一般の絞り込みだけを受ける。
3. 本番の起動時準備で新しい生成物を作ってから配信する。旧版の生成物は読み込まない。差し戻す場合も、旧版のコードが版の不一致を見て自分の形式へ作り直すため、手作業の変換は要らない。
4. `.jest/state` はテスト前の準備処理で作り直す。テスト用の固定生成物を手で書いている箇所は版3と宿主種別に合わせる。
5. 画面の変更はコードとデータを同じ変更で出し、ヘッダの高さ・トイレの対象・折りたたみの開閉をまとめて確認する。

## Verification

- トイレ: 分類の単体テスト、生成物の版とパースのテスト、対象種別の選択・次点の選択・同一施設の追加と重複排除のテスト。経路結果・場所詳細・PDF・MCPで要素の有無による差を確認する。
- 経路結果: トイレの場所ごとの `details` 構造、初期状態の閉、ハッシュによる開閉、再クリック、キーボード操作のテスト。色のクラス、行間のスコープ、トイレ名の見出し階層と読み上げ名を固定する。
- ルビとバッジ: 既存のルビ契約テストに、バッジの `top` が上方向であること、高さ自動化が無いこと、ルビOFF限定のボタン・タブ補正を追加する。バッジの注釈と自身の矩形、操作要素の文字位置はヘッドレスChromiumで計測する。
- 共通シェル: `ResizeObserver` を模擬して変数の更新を確認し、ヘッダの固定、スクロール余白、サイドバーの追従位置のクラスを固定する。実際のブラウザでガイドの目次とトイレのリンクを選び、見出しが見える位置を確認する。
- 注意書きとロール案内: カード内の順序と4行の順、リンクの属性、アイコンの位置と `aria-hidden`、320 CSS pxでの折り返しをテストする。
- 全体: `npm run typecheck`、`npm run lint`、`npm test`、`openspec validate refine-public-shell-usability --strict`。画面は現在のソースから起動し、幅320／390／1024 CSS px、ライト/ダーク、ルビON/OFFで確認する。
