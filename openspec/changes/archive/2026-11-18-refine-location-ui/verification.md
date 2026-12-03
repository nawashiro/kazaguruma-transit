# 場所一覧と場所詳細の検証記録

この記録は、アーカイブ時に未チェックだった7.3と7.4を、2026-12-01に実行して確かめた結果をまとめる。新しい要件やタスクは追加しない。結果は記載した時点と環境のものであり、サイト全体のWCAG適合を宣言しない。

## 実行した環境

- ビルド: `npm run build`の成果物を`npx next start`で配信した。
- ブラウザ: Chrome for Testing 158.0.8127.88（puppeteer同梱）。
- ライトテーマとダークテーマは`localStorage.theme`の`light`と`dark`で切り替えた。`data-theme`が`cupcake`と`dark`になることを確認した。

目視ではなく、ブラウザから算出値を取得して確かめた。この環境ではスクリーンショットを読めないため、色・寸法・要素構造の実測値を判定の根拠にした。

## 7.3 見た目の確認

場所一覧 `/locations/0702` と場所詳細の1ページで、ライトテーマとダークテーマの両方を確認した。

| 項目 | ライトテーマ | ダークテーマ |
|---|---|---|
| 車いす状態バッジの塗り | `badge-warning`（`oklch(0.79 0.184 86.047)`） | `badge-warning`（`oklch(0.82 0.189 84.429)`） |
| バッジ文字のコントラスト比 | 7.63:1 | 5.24:1 |
| カードの角丸 | 16px | 8px |
| 写真の上端の角丸 | 16px | 8px |
| 写真の下端の角丸 | 0px | 0px |
| 基本情報の行の揃え | `align-items: center` | `align-items: center` |
| 基本情報の文字サイズ | dt 16px / dd 16px | dt 16px / dd 16px |
| `btn-secondary`の最小高と文字 | 44px / 16px | 44px / 16px |
| 「提供」見出しの独立セクション | なし | なし |

一覧カードは、リンク自身が`card`で、最初の子が`figure`、`card-body`の先頭が`h3`だった。写真は`figure`の角丸で上端だけが切り取られ、下端は0pxで本文へ続く。4種の状態バッジはすべて`badge-success`・`badge-warning`・`badge-error`・`badge-neutral`の塗りバッジで、状態の文字を伴う。

OpenStreetMapの出典は、車いす情報と基本情報のセクションに1件ずつあり、独立した提供元セクションはない。これは仕様`location-ui`の「データの出典表示」が各セクションの直後に1件置く形を求めており、画面全体で1件に限るとはしていないためである。

## 7.4 アクセシビリティ監査

`npm run accessibility:strict`を6ルートに対して実行し、全件でaccessibility=1.00、color-contrast=1.00だった。

- `/`
- `/beginners-guide`
- `/locations/0702`
- `/locations/location-detail/urn:uuid:019ca6b1-dc00-7de7-8c55-4303aa3676d1`
- `/license`
- `/login`

Lighthouseは既定のライトテーマしか見ないため、ダークテーマはaxe-core 4.13.0で同じ6ルートを別に確認した。WCAG 2.0・2.1・2.2のAとAAを対象にし、ライトテーマとダークテーマの12回の実行で違反は0件だった。

この確認の途中で、両テーマに共通する既存の違反`aria-prohibited-attr`が見つかった。`SidebarLayout`の`drawer-overlay`が、役割を持たない`label`に`aria-label`を付けていた。読み上げ名を外して`aria-hidden="true"`にし、`src/components/layouts/__tests__/SidebarLayout.test.tsx`へ期待値を足した。修正後に12回とも違反0件である。

## 再現に使ったコマンド

Chromeの共有ライブラリがシステムに入っていない環境では、`/tmp/chrome-libs`へ展開したライブラリを`LD_LIBRARY_PATH`で渡し、`CHROME_PATH`で実行ファイルを指定した。この手順はこの作業環境だけのもので、リポジトリの設定ではない。

```bash
LD_LIBRARY_PATH=/tmp/chrome-libs/usr/lib/x86_64-linux-gnu \
CHROME_PATH=<Chrome for Testingの実行ファイル> \
LIGHTHOUSE_CHROME_FLAGS="--headless --no-sandbox --disable-dev-shm-usage --disable-gpu" \
LIGHTHOUSE_ROUTES="/,/beginners-guide,/locations/0702,/locations/location-detail/<id>,/license,/login" \
npm run accessibility:strict
```
