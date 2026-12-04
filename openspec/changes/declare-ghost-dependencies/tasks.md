# Tasks

## 1. 未宣言importの検査

- [x] 1.1 `__tests__/dependency-security.test.ts`へ、`src`と`scripts`の`.ts`、`.tsx`、`.mjs`を走査して`import`、`require`、動的`import`の指定子を集め、`node:`組み込み、`@/`、相対パス、宣言済み以外を未宣言として報告する検査を足し、`npm run test:unit -- __tests__/dependency-security.test.ts`が`fontkit`と`esbuild`を挙げて失敗することを確かめる
- [x] 1.2 同じテストへ、`next.config.ts`の`serverExternalPackages`の各パッケージが`package.json`に宣言されていることを確かめる項目を足し、`fontkit`で失敗することを確かめる

## 2. 幽霊依存の宣言

- [x] 2.1 `fontkit`を`dependencies`へ、`esbuild`を`devDependencies`へ、現行の解決値（`fontkit` 3.0.0、`esbuild` 0.25.8）で宣言し、`npm install`が成功することを確かめる
- [x] 2.2 `npm ls fontkit esbuild`で二重解決がないことを確かめ、`npm run test:unit -- __tests__/dependency-security.test.ts`が成功することを確かめる
- [x] 2.3 `node --test scripts/__tests__/skip-link-targets.test.mjs`はブラウザを要するため実行せず、`node -e "import('esbuild')"`が宣言だけで解決することを確かめる

## 3. serverExternalPackagesの一本化

- [x] 3.1 `src/lib/license/external-server-packages.ts`に`serverExternalPackages`の配列を移し、`next.config.ts`がそれをimportするよう変え、`npm run build`が成功することを確かめる
- [x] 3.2 `__tests__/next-config.license-plugin.test.ts`か新設の検査で、`next.config.ts`の`serverExternalPackages`が共有モジュールと一致することを確かめる

## 4. ライセンス一覧の補完

- [x] 4.1 `src/lib/license/dependencyLicenses.ts`の`EXTERNAL_SERVER_DEPENDENCIES`の手書きをやめ、共有モジュールの各パッケージについて`node_modules`の`package.json`から版とライセンス名を読む実装へ変え、`src/lib/license/__tests__/dependencyLicenses.integration.test.ts`へ、`serverExternalPackages`の全件が一覧に載ることを確かめる項目を足す
- [x] 4.2 ライセンス名が`package.json`にないパッケージを`UNKNOWN`として残すことを確かめる項目を足し、`npm run test:unit -- src/lib/license/__tests__/dependencyLicenses.integration.test.ts`が成功することを確かめる
- [x] 4.3 `npm run build`のあと、ライセンスページが使う実行時の一覧（`loadDependencyLicenses()`の戻り値）に`serverExternalPackages`の4件すべてが、導入済みの版とライセンス名で載ることを確かめる。`.next/server/public/licenses/dependencies.json`は`webpack-license-plugin`の生出力で、外部依存は実行時に合成されるため、同ファイルの内容では検証しない
- [x] 4.4 `src/app/license/__tests__/page.sections.test.tsx`と`page.regression.test.tsx`が成功することを確かめる

## 5. 全体の検証

- [x] 5.1 `npm run build`と`npm run test:unit`と`npx tsc --noEmit --incremental false`が成功することを確かめる
- [x] 5.2 `npm audit --omit=dev`と`npm audit`が0件のままであることを確かめる
- [x] 5.3 宣言の追加、`serverExternalPackages`の一本化、ライセンス一覧の補完を、それぞれ独立したコミットで記録する

## Workflow follow-up

- 変更のレビュー要件を満たしたあと、変更をアーカイブする。
- アーカイブ後に`openspec/specs/dependency-maintenance/spec.md`へ2要件が入ったことを確かめる。
