# Proposal

## Why

本番の`node_modules`は1.1GBある。このうち71MBは`@nostr-dev-kit/ndk`が宣言する`@codesandbox/sandpack-client`（67.4MB）と`shiki`（3.9MB + `@shikijs` 13MB）で、本体コードからは一度も参照されない。上流の`ai-guardrails`向けの宣言で、このアプリは使っていない。

さらに`better-sqlite3`が2つ入っている。`gtfs`が13.0.3を固定し、`@prisma/adapter-better-sqlite3`が`^12.6.0`で12.11.1を引き込むため、同じネイティブモジュールの実体が12.5MB重複する。

`prisma` CLI一式（`@prisma/studio-core` 44.1MB、`effect` 27.2MB、`@prisma/engines` 24.8MB、`@electric-sql/pglite` 23.3MB、`@prisma/dev` 19.0MB など）も本番に残る。`start`が毎回`prisma generate`を呼ぶため、pruneの対象にならない。ここは起動フローを変える判断が要るので、今回は設計に選択肢を書き、実装は別途決める。

## What Changes

- `package.json`の`overrides`に`@codesandbox/sandpack-client`と`shiki`の無効化を入れ、`@nostr-dev-kit/ndk`の未使用の間接依存を本番の`node_modules`から落とす。`npm ci`のあと`npm ls @codesandbox/sandpack-client shiki`が空になることを確かめる。
- `@prisma/adapter-better-sqlite3`の`better-sqlite3`を`overrides`で13系へ揃え、`better-sqlite3`の実体を1つにする。Prismaアダプタとの互換は`npm run test:server`とアプリ起動で確かめる。
- `prisma` CLIの本番同梱は**設計だけ**を書き、`start`から`prisma generate`を外す案と残す案の比較を`design.md`に置く。実装はしない。

**BREAKING** ではない。利用者向けの動作を変えずに、本番イメージの中身だけを減らす。

## Capabilities

### New Capabilities

なし。

### Modified Capabilities

- `server-dependency-security`: 本番に同梱する依存の削減と、削減後の機能検証の条件を加える。

## Impact

`package.json`、`package-lock.json`。`Dockerfile.prod`は`npm prune --production`のままで、`overrides`の効果を受ける。

本番の`node_modules`は、sandpack・shikiで約85MB、`better-sqlite3`の重複で12.5MB減る見込み。Prisma CLIの188MBは、設計の判断待ちとして残る。
