# Proposal

## Why

`npm test` は `.next` のビルド成果物が揃っていれば再ビルドせずに本番サーバを起動する。判定は manifest の有無だけを見るため、ソースを変更した後でも古いビルドが再利用される。実際に、12月7日に作った `.next` を掴んだ `npm test` が `webpack-runtime.js` で落ち、再ビルドすると通った。テストが古いコードを検証して緑になる状態は、テスト基盤として最も避けたい失敗ですわ。

## What Changes

- ビルド成果物の再利用判定に鮮度を加える。`.next/BUILD_ID` より新しいビルド入力があれば、production ビルドを作り直す。
- ビルド入力は `src`、`content`、`next.config.ts`、`tsconfig.json`、`package.json`、`prisma/schema.prisma`、`app-config.json`、`app-config.local.json` とする。
- manifest の有無による判定はそのまま残す。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `test-infrastructure`: ビルド成果物の再利用条件に鮮度を加える。

## Impact

- `scripts/production-build.ts`
- `scripts/__tests__/production-build.test.ts`
- `scripts/global-setup.ts`（呼び出しは変えない）
- `openspec/specs/test-infrastructure/spec.md`
