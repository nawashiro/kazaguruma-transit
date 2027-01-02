# Tasks

## 1. 失敗する検査を先に追加する

- [x] 1.1 `src/app/__tests__/public-shell-theme-contract.test.ts` に、選択タブの2px primaryリングが `tab-active` と `aria-selected="true"` の両方に効くこと、`.btn-secondary` の境界色が `--control-line` であること、primary と base-200 の比がライト／ダークで3:1以上であることを固定するテストを足し、`npx jest src/app/__tests__/public-shell-theme-contract.test.ts --selectProjects unit` が規則未実装で失敗することを確認する
- [x] 1.2 `scripts/accessibility-interactive-audit.ts` に、境界色を要素の内側ではなく隣接する祖先の面と比べる測定を足し、`/discussions` の `nav[aria-label="会話管理"] [role="tab"][aria-selected="true"]` の `::after` の枠をライト／ダークで測る検査を追加して、ビルド済みアプリに対する `npm run a11y:interactive` が現在の1.04:1／1.11:1を検出して失敗することを確認する
- [x] 1.3 `scripts/check-button-contrast.mjs` の Button フィクスチャを base-100／base-200／base-300 の面上に並べ、セカンダリボタンの境界3:1をライト／ダークと全状態で必須にし、サーバー起動下の同スクリプトが現在のCSSで失敗することを確認する

## 2. 選択タブの状態表示を実装する

- [x] 2.1 `src/app/globals.css` に、`tabs-box` の選択タブ（`tab-active` と `aria-selected="true"`）へ2px primary の擬似要素リングを重ねる共通ルールを足し、1.1の契約テストと1.2のライト／ダーク実測が通ることを確認する
- [x] 2.2 既存のタブのクラス契約（`tab-active`、`bg-base-100`、`aria-selected`）のテストがすべて通り、320px幅・文字200%・キーボードフォーカスで折り返しとフォーカス表示が変わらないことをブラウザで確認する

## 3. セカンダリボタンの境界を実装する

- [x] 3.1 `src/app/globals.css` に `.btn-secondary` の境界色を `var(--control-line)` にする共通ルールを足し、1.3の全テーマ・全面の境界測定が通り、primaryボタンの境界免除を含む既存のボタン監査が通ることを確認する
- [x] 3.2 結合したセカンダリボタンと単独のセカンダリボタンの見た目をライト／ダークで確認し、境界が継ぎ目やホバー・フォーカス表示を壊さないことを実ブラウザのスクリーンショットで確認する

## 4. 統合確認

- [x] 4.1 `npm run typecheck`、`npx jest src/app/__tests__/public-shell-theme-contract.test.ts --selectProjects unit`、`npm run a11y:ci`、サーバー起動下の `node scripts/check-button-contrast.mjs` がすべて通ることを確認する
- [x] 4.2 `podman` の `localhost/a11y-chrome:latest` で起動中のアプリをライト／ダーク各テーマ、狭い画面と広い画面で撮影し、選択タブのリングとセカンダリボタンの境界が視認でき、他の面や文字に退行がないことを確認する
