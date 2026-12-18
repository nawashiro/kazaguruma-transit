# Design

## Context

対象はNext.js 15のApp Router、React 19、daisyUI 5とTailwind 4で組んだ画面である。モバイルのナビゲーションはdaisyUIの`drawer`をチェックボックスとReactの状態で開閉し、デスクトップでは`lg:drawer-open`で常設する。色は`globals.css`のCSS変数とdaisyUIのテーマトークンで決まり、文字サイズはTailwindの`text-*`とdaisyUIの`.label-text`が混在する。討論の詳細はNostrのrelayからクライアントで読み、サインアップはパスキー認証、404はNext.jsの既定ページのままである。

検証はJestとTesting Library、`scripts/__tests__/skip-link-targets.test.mjs`のようなPuppeteer、Lighthouseの`accessibility-audit.ts`がある。Quality GateはproductionビルドとJestのあとにスキップリンクのブラウザ検証を実行するが、アクセシビリティ監査は実行していない。

## Goals / Non-Goals

**Goals:**

- 仕様`accessibility`のP1要求を、daisyUIの見た目を保ったまま満たす。
- コントラストとフォーカスの検証を、静的なスコアではなく実ブラウザの実測で行う。
- 監査をQuality Gateの一員にし、対象画面と動的状態を契約として固定する。
- すべての修正を、先に失敗するテストで示す。

**Non-Goals:**

- 提案のNon-goalsに挙げたP2（プレビューのフォーカス、テーマ切替の意味論、タブの意味論、固定ルビボタン、カードのリンク名、画像の代替、現在地表示、初期H1、PDFの状態通知、200%文字拡大のトップバー）は扱わない。
- デザインの全面刷新やdaisyUIからの脱却はしない。

## Decisions

### 1. ドロワーはdaisyUIのまま、モバイルだけモーダルとして扱う

`SidebarLayout`の`drawer`は残し、`lg`未満で開いたときだけ、フォーカスと読み上げの境界をモーダル相当にする。

- 開く操作で、可視のナビゲーション先頭のリンク（または追加する閉じるボタン）へフォーカスを移す。
- 開いている間は`drawer-content`に`inert`を付け、覆われた本文をフォーカスとアクセシビリティツリーの両方から外す。`inert`はデスクトップでは付けない。
- `drawer-side`の内側に`role="dialog"`と`aria-modal="true"`、既存の`nav`のラベルを渡す。閉じるボタンを追加する。
- Tabはナビゲーション内で循環させ、末尾から先頭へ戻す。Escapeと閉じるボタンとオーバーレイのクリックで閉じ、フォーカスをメニューボタンへ返す。
- メニューボタンの`aria-controls`をナビゲーションの`id`へ変え、`aria-expanded`を状態に合わせる。実装用チェックボックスは`aria-hidden="true"`と`tabIndex={-1}`のままにする。
- デスクトップの常設サイドバーは従来どおりで、開閉のフォーカス制御を要求しない。`matchMedia("(min-width: 1024px)")`で分岐する。

代替案として`<dialog>`への置き換えを検討したが、デスクトップの常設サイドバーとdaisyUIの見た目を二重に作り直すことになるため採らない。フォーカストラップだけを手書きして`inert`を付けない案は、支援技術が覆われた本文を読めてしまうため採らない。

### 2. コントラストはコンポーネント単位のトークンで直す

daisyUIのテーマ全体を塗り替えず、問題の出ている部品だけを上書きする。値は`color-mix(in oklab, var(--color-base-content) X%, transparent)`で作り、ライトとダークの両方で実測する。

- **タブ**: 討論の会話管理・会話詳細・承認待ち/済みの各タブに`text-base-content`を付ける。既存の`.tabs.tabs-box>.tab.text-base-content`の上書きが効くようになり、非選択タブは50%の3.17:1から基底色の13:1前後になる。場所カテゴリのタブは既に`text-base-content`を持つため変更しない。
- **ラベル**: `.label-text`を16px、`color: var(--color-base-content)`にする。14px・4.45:1の両方を同時に解消する。
- **プレースホルダ**: `::placeholder`を基底色の75%前後、`opacity: 1`にする。50%の3.28:1を4.5:1以上へ上げる。値はライトの実測で決める。
- **入力の境界**: `.input`、`.select`、`.textarea`の境界を基底色の60%前後へ上げ、2pxの境界で3:1以上にする。`input-error`などの状態色は除外し、フォーカス時のリングは既存の3pxを維持する。
- **チェックボックス**: 未選択の輪を基底色系の3:1以上にする。選択時の塗りはprimaryのままにし、チェック印のコントラストを別途確認する。

`::placeholder`はブラウザによって透明度が重なるため、色と`opacity`の両方を指定する。ダークテーマでは同じ式が暗い背景に対して自動で追随するが、値は実測し、必要ならテーマ別に調整する。

代替案としてdaisyUIのテーマ変数を一括で変更する案は、ブランド色と他の画面の見た目を巻き込むため採らない。タブごとにクラスを足す案は変更箇所が3つに増えるが、どのタブを直したかがレビューで自明になるため採る。

### 3. サインアップは`noValidate`で全件を一度に検証する

現在の`onInvalid`は、ブラウザが不正な入力ごとに発火するたびに1つの`attemptError`を上書きする。最後の入力のメッセージだけが残る原因である。

- `<form noValidate>`にし、`handleSubmit`でパスキー名、利用規約、プライバシーポリシーをまとめて検証する。
- エラーは`Record<"passkeyName" | "terms" | "privacy", string>`で保持し、全件をフォーム先頭のエラー要約（`role="alert"`、見出しと箇条書き、`tabIndex={-1}`）に出す。要約へフォーカスを移す。
- 各入力は`aria-invalid`と、自分用のエラー要素だけを指す`aria-describedby`を持つ。共通の`errorId`を全入力に付ける現在の形をやめる。
- 入力が変わったらその項目のエラーだけを消し、再送信で再評価する。`required`は意味付けとして残すが、ブラウザの吹き出しは`noValidate`で止める。
- 既存の`getValidationMessage`は、項目ごとの文言を返す関数として再利用する。

代替案として`onInvalid`で全件を集める案は、ブラウザごとの発火順とタイミングに依存し、テストが不安定になるため採らない。エラー要約を出さず最初の不正入力だけにフォーカスする案は、3件のうち2件が見えないままになるため採らない。

### 4. タイトルと404はNext.jsのメタデータで直す

- **設定**: `src/app/settings/layout.tsx`を追加し、`metadata.title`を「設定 - 風ぐるま」にする。ページ本体はクライアントコンポーネントのままでよい。
- **ライセンス**: `src/app/license/page.tsx`に`metadata.title`を追加する。
- **討論詳細**: 会話データが読み込まれたら`document.title`を「<会話名> - 風ぐるま」へ更新する。初期表示は「意見交換 - 風ぐるま」のままでよい。会話名は既に`discussion`から取れる。
- **404**: `src/app/not-found.tsx`を追加し、日本語のH1、説明、ホームへのリンク、サイトのヘッダーを置く。`metadata.title`を「ページが見つかりません - 風ぐるま」にする。英語の案内は残さない。`title`要素が1つになることをcurlとブラウザの両方で確認する。
- Next.jsの既定404が`title`を重複させる挙動が残る場合は、`not-found.tsx`のメタデータを`title.absolute`にするか、専用のルートで解消する。この検証は実装の最初のタスクに置く。

### 5. 監査はLighthouseとPuppeteer＋axeの二段にする

- `DEFAULT_A11Y_ROUTES`に`/discussions`、`/discussions/create`、`/signup`、`/settings`、存在しないURL（404）を加える。既存のLighthouse監査は静的な画面の文字コントラストとARIAを担当する。
- 新しい`scripts/accessibility-interactive-audit.ts`をPuppeteerで動かし、次の状態を検査する。
  - 390pxでドロワーを開き、フォーカスが可視ナビゲーション内にあり、各Tab停止位置が`elementFromPoint`で覆われていないこと。Escapeで閉じ、フォーカスがメニューボタンへ戻ること。
  - コントラストの実測。`getComputedStyle`とcanvasで実効色を作り、文字4.5:1、非文字3:1をライトとダークで検査する。入力、チェックボックス、非選択タブ、ラベル、プレースホルダを含む。
  - サインアップの空送信で、3件のエラー、`aria-invalid`、各`aria-describedby`、フォーカス先を検査する。
  - 404のタイトルが1つで、H1が日本語で、ホームへのリンクがあること。
  - 設定、ライセンス、404のタイトル。討論詳細のタイトルは、外部relayに依存するブラウザ監査ではなく、会話データを固定したコンポーネントテストで確認する。
- 討論のプレビュー状態は、外部relayに依存してブラウザ監査を不安定にしないため、Testing Libraryのコンポーネントテストで名前とロールを検査する。ブラウザ監査の対象は、データなしでも再現できる状態に限る。
- `npm run a11y:ci`を`start-server-and-test "next start" ... "npm run accessibility:strict && tsx scripts/accessibility-interactive-audit.ts"`にし、Quality Gateのスキップリンク検証の後に実行する。`accessibility:ci`の`dev`起動はproductionビルドと挙動が違うため、`next start`へ統一する。
- axe-coreを直接importするため、開発依存に明示する。Lighthouseの推移的依存に頼らず、バージョンを固定する。

### 6. テストを先に書く

1. Testing Libraryで、討論の`select`の名前、サインアップの全エラーと関連付け、ドロワーの`aria-expanded`・Escape・フォーカス戻しを書く。JSDOMでは覆われ判定ができないため、覆われはブラウザテストに回す。
2. Puppeteerで、ドロワーの覆われ、コントラスト、404のタイトル、ページタイトルを書く。最初は現状で失敗することを確認する。
3. 監査設定の契約テストで、必須ルートが抜けたら失敗するようにする。
4. 実装して緑にし、最後にQuality Gateへ配線する。

## Risks / Trade-offs

- **`inert`とdaisyUIの相性** → `drawer-content`へ付けるとデスクトップの常設ナビゲーションまで不活性になり得る。`matchMedia`でモバイルのときだけ付け、デスクトップのテストを残す。
- **CSSの詳細度** → daisyUIの`input-error`や`tab-active`、ダークテーマの上書きが勝つ可能性がある。`:not()`で状態色を除外し、ライトとダークの実測テストを必須にする。
- **`noValidate`でブラウザのネイティブエラーが消える** → 自前の要約と各項目のエラーを必ず出し、全件をテストする。
- **404のタイトル重複が残る** → 実装最初にcurlで`title`要素の数を確認し、`title.absolute`などの代替を試す。回帰テストを追加する。
- **討論詳細のタイトルがクライアント更新になる** → 初期表示は汎用タイトルのまま。会話データ到着後に更新し、戻る・進むで他ページのタイトルを壊さないことを確認する。
- **CIのChrome依存** → スキップリンク検証が既にPuppeteerをCIで動かしているため、同じ実行環境を使う。失敗時にブラウザを確実に閉じる。
- **外部relay依存** → プレビュー状態はコンポーネントテストに限定し、ブラウザ監査をネットワークに依存させない。
- **axe-coreの追加** → 開発依存のみ。ライセンスページの生成物と依存テストに影響しないか確認する。

## Migration Plan

データ移行はない。画面と監査の変更だけなので、通常のデプロイで反映する。問題があれば変更単位でrevertできる。Quality Gateの監査を先に有効にすると既存の違反で赤くなるため、修正と監査の配線を同じ変更で行い、段階的には「監査の対象追加 → 修正 → strict化」の順に進める。

## Open Questions

なし。404のメタデータの重複は実装時に検証する技術的な未知であり、失敗しても仕様とタスクの構成は変わらない。
