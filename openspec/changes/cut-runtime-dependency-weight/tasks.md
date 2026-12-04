# Tasks

## 1. 削減前の記録

- [x] 1.1 `du -sb node_modules`と`npm ls --omit=dev --all --parseable | wc -l`を実行し、削減前の大きさと本番の依存数を記録する
- [x] 1.2 `npm ls @codesandbox/sandpack-client shiki better-sqlite3`を実行し、削減対象の解決値と重複の状態を記録する

## 2. 未使用の間接依存

- [x] 2.1 `package.json`の`overrides`に`@codesandbox/sandpack-client`と`shiki`を落とす指定を足し、`npm ci`のあと`npm ls @codesandbox/sandpack-client shiki`の解決先が`empty-npm-package`になり、`node_modules`から`@codesandbox`、`shiki`、`@shikijs`の実体が消えていることを確かめる（`npm ls`が空にはならない）
- [x] 2.2 `overrides`で落とせない場合は`Dockerfile.prod`の`npm prune --production`の直後に`rm -rf node_modules/@codesandbox node_modules/shiki node_modules/@shikijs`を足し、その理由を`design.md`へ追記する（`overrides`が効いたため不要。`Dockerfile.prod`は変更していない）
- [x] 2.3 `npm run build`と`npm run test:unit`と`npm run test:server`が成功することを確かめる

## 3. ネイティブモジュールの重複

- [x] 3.1 `package.json`の`overrides`で`@prisma/adapter-better-sqlite3`の`better-sqlite3`を`13.0.3`に揃え、`npm ci`のあと`find node_modules -type d -name better-sqlite3`が1件になることを確かめる
- [x] 3.2 `npm run test:server`が成功し、`npm run start`で起動して経路検索とPDF生成が成功することを確かめる
- [x] 3.3 揃えた版で起動かテストが失敗した場合は揃える前へ戻し、失敗の内容と重複を残す判断を記録する

## 4. Prisma CLIの設計

- [x] 4.1 `design.md`へ、案A（`prisma`を`devDependencies`へ移し、`start`から`prisma generate`を外す）で触る箇所として`package.json`の`start`と`postinstall`、`Dockerfile.prod`の`npm run build`、`src/generated/prisma`の生成タイミングを列挙し、`grep -n "prisma generate\|prisma" package.json Dockerfile.prod`の結果と対応していることを確かめる
- [x] 4.2 案Aの未解決点（`postinstall`の扱い、本番での生成物の作り方）を`design.md`の該当箇所へ追記し、実装を別の変更とすることを明記する

## 5. 削減後の確認と記録

- [x] 5.1 `du -sb node_modules`と`npm ls --omit=dev --all --parseable | wc -l`を再実行し、削減前との差を記録する
- [x] 5.2 `npm run build`と`npm run test:unit`と`npm run test:server`と`npx tsc --noEmit --incremental false`が成功することを確かめる
- [x] 5.3 `npm audit --omit=dev`と`npm audit`が0件のままであることを確かめる
- [x] 5.4 削減を、未使用の間接依存とネイティブモジュールの重複の2コミットに分けて記録する

## Workflow follow-up

- 変更のレビュー要件を満たしたあと、変更をアーカイブする。
- アーカイブ後に`openspec/specs/server-dependency-security/spec.md`へ3要件が入ったことを確かめる。
- Prisma CLIの実装は、この変更とは別の`openspec new change`で起票する。
