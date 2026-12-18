# Tasks

仕様は `specs/accessibility`、`specs/web-typography`、`specs/test-infrastructure`、実装方針は `design.md` を参照する。

## 1. 監査の土台

- [x] 1.1 `scripts/__tests__/accessibility-audit-config.test.ts` に、討論一覧、討論作成、サインアップ、設定、404が監査対象に含まれることを検査するテストを追加し、`npx jest --selectProjects unit --runTestsByPath scripts/__tests__/accessibility-audit-config.test.ts` で現状のREDを確認する
- [x] 1.2 `scripts/accessibility-audit-config.ts` の `DEFAULT_A11Y_ROUTES` に不足ルートを追加し、1.1のテストをGREENにする
- [x] 1.3 `axe-core@4.13.0` を開発依存に追加し、`npm ls axe-core` と `npm run build` で導入を確認する
- [x] 1.4 `scripts/accessibility-interactive-audit.ts` の骨組み（Puppeteerの起動、対象一覧、失敗時の非ゼロ終了、ブラウザの確実な終了）と `a11y:interactive` スクリプトを追加し、`npm run build && npm run a11y:interactive` で起動と終了を確認する

## 2. モバイルのナビゲーション

- [x] 2.1 `src/components/layouts/__tests__/SidebarLayout.test.tsx` に、開いたときのフォーカス、`aria-expanded`と`aria-controls`、Escapeで閉じてトリガーへ戻ることを検査する失敗テストを追加し、`npx jest --selectProjects unit --runTestsByPath src/components/layouts/__tests__/SidebarLayout.test.tsx` でREDを確認する
- [x] 2.2 インタラクティブ監査に、390pxでドロワーを開き、Tabごとに `elementFromPoint` でフォーカスが覆われていないこと、Escapeで閉じることを検査するチェックを追加し、`npm run build && npm run a11y:interactive` でREDを確認する
- [x] 2.3 `SidebarLayout` にフォーカス移動、`inert`、閉じるボタン、Escape、フォーカス戻し、`aria-controls` の修正を実装し、2.1と2.2をGREENにする
- [x] 2.4 1024px以上で常設サイドバーが `inert` にならず、通常のTab順で到達できることをRTLまたはブラウザチェックで確認する

## 3. 討論フォームの名前

- [x] 3.1 討論詳細の投稿フォームで、ルートとバス停の `select` が「ルート」「バス停」の名前で取得できることを検査する失敗テストを追加し、`npx jest --selectProjects unit --runTestsByPath src/app/discussions/[naddr]/__tests__/page.accessibility.test.tsx` でREDを確認する
- [x] 3.2 `select` に `id` と `htmlFor`（または `aria-label`）を追加し、3.1をGREENにする
- [x] 3.3 討論詳細で `select-name` のaxe違反が出ないことを、3.1のテストまたはインタラクティブ監査で確認する

## 4. サインアップのエラー

- [x] 4.1 `src/components/auth/__tests__/AuthenticationForm.test.tsx` に、空送信で3件すべてのエラー、3入力の `aria-invalid`、各自の `aria-describedby`、要約へのフォーカスを検査する失敗テストを追加し、`npx jest --selectProjects unit --runTestsByPath src/components/auth/__tests__/AuthenticationForm.test.tsx` でREDを確認する
- [x] 4.2 `AuthenticationForm` を `noValidate` と送信時検証に変え、エラー要約、項目別エラー、フォーカス移動を実装し、4.1をGREENにする
- [x] 4.3 1件修正後の残エラーと、1件だけ不正な場合のテストを追加し、GREENを確認する

## 5. コントラストと16px

- [x] 5.1 インタラクティブ監査に、ライトとダークの非選択タブ、ラベル、プレースホルダ、入力境界、チェックボックス境界のコントラスト実測と、`.label-text` の16px検査を追加し、`npm run build && npm run a11y:interactive` でREDを確認する
- [x] 5.2 タブへの `text-base-content`、`.label-text` の16pxと基底色、プレースホルダ75%、入力境界60%、チェックボックス境界の上書きを実装し、5.1をGREENにする
- [x] 5.3 エラー状態とフォーカス状態の境界が壊れていないこと、ダークテーマでも基準を満たすことを監査で確認する

## 6. タイトルと404

- [x] 6.1 インタラクティブ監査に設定・ライセンス・404のタイトル検査を追加し、討論詳細のタイトルは会話データを固定したコンポーネントテストで検査する。`npm run build && npm run a11y:interactive` と該当JestでREDを確認する
- [x] 6.2 設定の `layout.tsx`、ライセンスの `metadata`、討論詳細の `document.title` 更新、`src/app/not-found.tsx` を実装し、6.1をGREENにする
- [x] 6.3 `curl -s http://127.0.0.1:3000/__missing__ | grep -c '<title'` が1であり、ブラウザの `document.title` が404を示すことを確認する

## 7. Quality Gateと文書

- [x] 7.1 `a11y:ci` を `next start`、Lighthouse、インタラクティブ監査に整え、`.github/workflows/quality-gate.yml` のスキップリンク検証の後に追加し、`npm run a11y:ci` をローカルで通す
- [x] 7.2 `README.md` のQuality Gate一覧と `docs/reference/accessibility/web-accessibility-policy.md` の検証手順に、`a11y:ci` と動的状態の監査を追記し、記載したコマンドが実行できることを確認する
- [x] 7.3 `npm run lint`、`npm run typecheck`、`npm test`、`npm run build`、`npm run a11y:ci` を通し、失敗があれば修正する

## Workflow follow-up

- レビュー後に変更をアーカイブし、アーカイブ結果を確認する。
