# Design

## Context

本番の`node_modules`は約1.1GB。`Dockerfile.prod`は`npm prune --production`のあともそれを残し、`compose.prod.yml`は`npm run start`で起動する。

`@nostr-dev-kit/ndk@3.0.3`は`@codesandbox/sandpack-client`と`shiki`を宣言するが、`dist/index.mjs`にも`src`にも参照がない。上流の`ai-graardrails`向けの宣言である。

`better-sqlite3`は`gtfs@4.20.1`が`13.0.3`を固定し、`@prisma/adapter-better-sqlite3@7.10.1`が`^12.6.0`で`12.11.1`を引き込む。ネイティブモジュールの実体が2つある。

`package.json`の`start`は`prisma generate && npm run import-gtfs && npm run prepare-data && next start`。`prisma`は`dependencies`にあり、`npm prune --production`で落ちない。CLI一式は`@prisma/studio-core` 44.1MB、`effect` 27.2MB、`@prisma/engines` 24.8MB、`@electric-sql/pglite` 23.3MB、`@prisma/dev` 19.0MB、`prisma`本体42.0MBで、`@prisma/client`の74.5MBと別に188MB。

## Goals / Non-Goals

**Goals:**

- 参照のない間接依存85MBを本番から落とす。
- `better-sqlite3`の重複12.5MBを1つにする。
- Prisma CLIを本番から外す選択肢を、起動フローへの影響とともに比較する。

**Non-Goals:**

- Prisma CLIの削減の実装。設計の比較までを今回の範囲とする。
- `@nostr-dev-kit/ndk`の版の更新や差し替え。
- `output: "standalone"`への移行。
- `npm audit`の警告対応。現状0件で、この変更で増やさないことだけを確かめる。
- `lucide`、`daisyui`、`tsx`、`webpack-license-plugin`の見直し。

## Decisions

### sandpackとshikiは`overrides`で落とす

`@nostr-dev-kit/ndk`の`dependencies`から消す手段は、上流の修正を待つか、`overrides`で解決を潰すかの2つ。上流は`ai-guardrails`向けに宣言しており、このアプリの利用形では消える見込みがない。`overrides`で`@codesandbox/sandpack-client`と`shiki`を空にする。

npmの`overrides`は値に`"npm:..."`以外の擬似指定を許さないため、実現方法は次のいずれかになる。

- `overrides`で`@nostr-dev-kit/ndk`の依存を丸ごと差し替える（`$`参照を使って他の依存を保つ）
- `Dockerfile.prod`の`npm prune --production`のあとに`rm -rf node_modules/@codesandbox node_modules/shiki node_modules/@shikijs`を足す

前者は`package.json`だけで完結し、開発機とCIの両方に効く。後者は本番イメージだけを削るが、`npm ci`のたびに開発機へは入り続ける。**`overrides`を第一候補**とし、落とせない場合に限り`Dockerfile.prod`の削除で代替する。どちらを採るかは、実装時に`npm ci`と`npm run build`で確かめて決める。

`node_modules`の削除だけで済ませると、`npm ci`をやり直すたびに戻る。CIのキャッシュや開発機の再現性を考えると、宣言側で落とすほうが筋が良い。

### `better-sqlite3`は`overrides`で13系へ揃える

`@prisma/adapter-better-sqlite3`の要求は`^12.6.0`で、13系は範囲外。`overrides`で`@prisma/adapter-better-sqlite3`の`better-sqlite3`だけを`13.0.3`へ固定する。アダプタは`better-sqlite3`のAPIのうち`Database`と`prepare`、`all`、`run`程度しか使わず、12から13の破壊的変更は`node:`組み込みの利用と型の整理が中心で、実用上の差は小さいと見ている。

ただしこれは推測であり、**互換は`npm run test:server`と起動で確かめる**。失敗したら揃える前へ戻す。

代替案として`gtfs`側を12系へ下げる手もあるが、`gtfs`は`13.0.3`を固定しており、下げると`gtfs`の動作を変える。`gtfs`は取込スクリプトだけが使うので、影響は起動時の`import-gtfs`に出る。どちらを動かすかは、変更の小ささで選ぶ。`overrides`で1行足すだけのアダプタ側を先に試す。

### Prisma CLIは設計だけを書く

`start`から`prisma generate`を外す案と、残す案を比べる。

**案A: `prisma`を`devDependencies`へ移す**

- `start`を`npm run import-gtfs && npm run prepare-data && next start`へ変える。
- `src/generated/prisma`はビルド時に作る。`Dockerfile.prod`は`npm run build`の前に`prisma generate`を通す。
- `postinstall`の`prisma generate`も、開発機では`npm install`のあとに走るので影響を受けない。本番は`npm ci --omit=dev`で`prisma`が入らないため、`postinstall`が失敗する。`postinstall`から`prisma generate`を外すか、`|| true`で握り潰すかの判断が要る。
- 削減は188MB。

#### 案Aが触る箇所

`grep -n "prisma generate\|prisma" package.json Dockerfile.prod`の結果と対応させる。

| 箇所 | いまの内容 | 案Aでの扱い |
|---|---|---|
| `package.json`の`start` | `prisma generate && npm run import-gtfs && npm run prepare-data && next start` | `prisma generate`を落とし、生成物をビルドで用意する前提に変える |
| `package.json`の`postinstall` | `prisma generate` | `npm ci --omit=dev`で`prisma`が無いとき失敗する。外すか、`prisma`の有無で分岐する |
| `package.json`の`dev`と`build` | いずれも`prisma generate`を通す | そのまま。開発機とビルドには`prisma`が要る |
| `package.json`の`dependencies`の`prisma` | `7.10.1` | `devDependencies`へ移す |
| `Dockerfile.prod` | `COPY prisma ./prisma`と`npm ci`のあと`npm run build` | `npm run build`が`prisma generate`を含むので、この1行で生成物ができる。`src/generated/prisma`は`.gitignore`の79行目で追跡外のため、イメージ内でビルド中に作る |
| `src/generated/prisma` | `.gitignore`の79行目で追跡外。584KB | 生成のタイミングは`npm run build`。実行時は生成済みの`.js`と型だけを読む |

`src/generated/prisma`は`src/lib/db/create-prisma-client.ts`などが実行時に読む。`prisma`CLIの削減は、この生成物を本番イメージに残したまま、CLI一式だけを落とす話である。

#### 案Aの未解決点

- **`postinstall`の扱い**: 本番の`npm ci --omit=dev`では`prisma`が入らないため、`postinstall`の`prisma generate`は失敗する。`|| true`で握り潰すと、開発機での生成失敗も見逃す。`node -e "..."`で`prisma`の有無を見て分岐するほうが範囲は狭いが、`package.json`の`scripts`が複雑になる。判断は別の変更で行う。
- **本番での生成物の作り方**: 生成物は`.gitignore`で追跡外であり、Dockerfileのビルド中に作るしかない。`npm run build`が`prisma generate && next build`である限り、`prisma`はビルド段階の`node_modules`に要る。`npm prune --production`をビルドの後に置けば、イメージには残らない。現在の`Dockerfile.prod`はその順序になっており、`npm ci`（全依存）→`npm run build`（生成を含む）→`npm prune --production`で足りる。
- **`prisma generate`を`start`から外したときの不整合検出**: いまは起動のたびに生成し直すため、`schema.prisma`と生成物のずれを起動時に検出できる。案Aではビルド時にしか生成しないため、`schema.prisma`だけを直して再ビルドしない運用ではずれが残る。開発機の`dev`と`build`が`prisma generate`を通るので、通常の作業では起きない。

**この変更では案Aを実装しない。** 起動フローの変更、`postinstall`の分岐、本番の生成手順の3点を同時に扱う必要があり、依存削減とは別の判断を含む。実装は別の変更として起票する。

**案B: 現状維持**

- `start`の`prisma generate`が毎回走る。起動に数秒かかり、188MBが残る。
- 生成物と`schema.prisma`の不整合を起動時に検出できる利点はある。

**判断**: 案Aは`postinstall`と`Dockerfile.prod`のビルド手順に手を入れる必要があり、起動フローの変更を含む。今回の変更では**案Aを実装せず、比較だけを残す**。実装するなら、`Dockerfile.prod`の`npm run build`が`prisma generate`を通すこと、`postinstall`の扱い、開発機の`npm install`が壊れないことを別の変更で確かめる。

### 削減の効果は削除後の`node_modules`で測る

`npm ls`の空表示は、解決が消えたことしか示さない。実際の削減量は、`npm ci`のあとの`du -s`で測り、削減前後の値を記録する。起動確認まで通して初めて採用する。

#### 実測値

2026年12月4日にこの作業ツリーで測った。

| 指標 | 削減前 | 削減後 | 差 |
|---|---|---|---|
| `du -sb node_modules` | 1,318,820,370 | 1,224,529,581 | -94,290,789（約90MiB） |
| `npm ls --omit=dev --all --parseable \| wc -l` | 579 | 540 | -39 |
| `better-sqlite3`の実体数 | 2 | 1 | -1 |

`npm ls @codesandbox/sandpack-client shiki`は空にならない。`overrides`は解決先を`empty-npm-package@1.0.0`へ差し替えるため、NDKの宣言は残り、名前は解決済みとして表示される。判定は名前の有無ではなく、実体の大きさで行う。削減前は`@codesandbox` 66M、`shiki` 3.9M、`@shikijs` 13Mの実体があり、削減後はいずれもディレクトリごと消え、空パッケージ2件（合計165KB未満）だけが残る。

この相違のため、タスク2.1の「`npm ls`が空になる」は実現しない。同タスクの合格条件は、`du -sb`の減少と、空パッケージ以外の実体が無いことで判定する。

## Risks / Trade-offs

- [`overrides`でsandpackを落とした結果、NDKの別の機能が壊れる] → `import`の参照がないことを確認済み。壊れた場合は`npm run test:unit`と`test:server`で検出し、`overrides`を戻す。
- [`shiki`を落とすと、NDKが`ai-guardrails`経由で読み込む経路が壊れる] → このアプリは`ai-guardrails`を使わない。`dist/index.mjs`に参照がないことを確認済み。
- [`better-sqlite3`を13系へ揃えると、Prismaアダプタが実行時に落ちる] → `npm run test:server`と起動で確かめる。落ちたら12.11.1のままにして、重複を残す判断を記録する。
- [`overrides`が将来の`npm`の版で解釈を変える] → `package-lock.json`に解決結果が固定される。`npm ci`で再現することをCIが確かめる。
- [`Dockerfile.prod`の`rm -rf`を採る場合、開発機では削減されない] → 宣言側で落とせないときの次善策とし、採る場合は理由を`design.md`に追記する。

## Migration Plan

1. `overrides`を足す前に、削減前の`du -sh node_modules`と`npm ls --omit=dev --parseable | wc -l`を記録する。
2. `@codesandbox/sandpack-client`と`shiki`の`overrides`を試し、`npm ci`のあと`npm ls`が空になることを確かめる。
3. `npm run build`、`npm run test:unit`、`npm run test:server`を通す。
4. `npm run start`で起動し、経路検索とPDF生成を1回ずつ実行する。
5. `better-sqlite3`の`overrides`を足し、同じ検証を繰り返す。
6. 削減前後の`node_modules`の大きさを記録する。
7. ロールバックは`package.json`と`package-lock.json`の復元で足りる。`Dockerfile.prod`を触った場合はその行も戻す。
