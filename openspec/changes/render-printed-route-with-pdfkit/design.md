# Design

## Context

現行のPDF生成は`src/app/api/pdf/generate/route.ts`がPuppeteerでChromeを起動し、`src/lib/pdf/route-html.ts`が組んだHTMLを`page.pdf`で印刷している。地図は`src/lib/pdf/print-map.ts`がMapLibreをページへ注入して描く。動機はproposal.mdを参照。

外側の制約は実測で確かめた。以下の決定はすべてこの表から導いている。

| 制約 | 実測 |
|---|---|
| 現行のChromeが出力するPDF | `/StructTreeRoot`、`/MarkInfo`、`/Lang (ja)`、`aria-label`由来の`Figure`の`/Alt`を持つ。つまり現状はタグ付きPDFで、置き換えるとこれを失う |
| pdfkit 0.21のタグ付きPDF | `/StructTreeRoot`、`/MarkInfo /Marked true`、`/Lang (ja-JP)`、`Figure`の`/Alt`に日本語を格納できる |
| @react-pdf/renderer 4.3.0 | タグ付きPDFを出さない。`/Alt`も出さない。和文を`から-`のように自動ハイフネーションする |
| @react-pdf/renderer 4.9.2 | ハイフネーションは直った。タグ付きPDFと`/Alt`は出さない |
| pdfmake 0.3.15 | 空の`StructTreeRoot`を作るが構造要素を書かない。画像の代替テキストを出さない |
| maplibre-native 6.4.1 | このマシンで`libOpenGL.so.0`が無く`ERR_DLOPEN_FAILED`。サーバーでベクタ地図を描く道は塞がっている |
| pdfkit の和文折り返し | 禁則処理をしない。幅いっぱいに組むと`、`や`」`が行頭に来る |
| pdfkit の可変フォント | 太さ軸を見ない。`NotoSansJP-Variable.ttf`は`NotoSansJP-Thin`として埋め込まれる |
| BIZ UDGothic の字幅 | 数字は0.500em、かなは1.000em。時刻の列が揃う |
| BIZ UDPGothic の字幅 | 数字は0.760emと0.630emで不揃い。詰め組みのため時刻の列が揃わない |
| BIZ UDGothic の字形 | 地点索引11,480名の文字1,887種のうち5字（`ệ喱內숙소`）が欠ける |
| Noto Sans CJK JP の字形 | 同じ1,887種をすべて持つ。15.7MB |
| 地図の合成 | 1536x700でz17・35枚・0.7秒・593KB。2048x1293でz18・54枚・0.9秒・717KB |
| `sharp`のグレースケール | `.grayscale()`だけでは4チャンネルのまま。`.flatten()`と`.toColourspace('b-w')`で1チャンネルになる |
| 現行依存の監査 | high/criticalは0件 |

## Goals / Non-Goals

**Goals:**

- Chromeを起動せずに、A4 2ページのPDFを決まった時間で生成する。
- 現行のタグ付きPDFと代替テキストの水準を落とさない。
- 地図を現行より大きく、モノクロで読める濃淡で刷る。
- 日本語の折り返しを、紙面で読める品質にする。

**Non-Goals:**

- ベクタタイルの自前配信。OpenFreeMapのスタイルをサーバーで再現することはしない。
- 多言語の紙面。日本語の紙面だけを作り、字形のない外国語はNotoへ落として読める形にする。
- 現行のHTML組版（`route-html.ts`）の温存。KISSの原則に従い、置き換えて消す。

## Decisions

### 1. 描画はpdfkit、地図の合成はsharp

PDFをA4の座標に直接描き、地図はタイルを貼った画像として埋め込む。

pdfkitを選んだ理由は、タグ付きPDFと代替テキストを出せること。これは現行のChromeが既に満たしている水準で、落とせない。@react-pdf/rendererは宣言的に書けて楽だが、代替テキストを出せないため「地図の読み上げ名」の要求を捨てることになる。

地図は`sharp`でタイルを貼り、SVGで折れ線とマーカーを重ね、1チャンネルのPNGにする。`sharp`は既に依存にあり、画像の派生生成で使っている。ベクタ地図をサーバーで描く案（maplibre-native）はこの環境で動かなかった。

### 2. 地図タイルはOpenStreetMapの標準ラスタ

Issueの「普通のOSMタイルを少しだけ加工する」に素直に従う。ラスタタイルは注記まで含んだ完成品なので、ラベルの配置を自前で実装せずに済む。現行のMapLibreはスタイルとglyphの取得まで抱えており、過剰だった。

配信元の利用条件（https://operations.osmfoundation.org/policies/tiles/）に従い、次の4点を実装する。

- `User-Agent`に`kazaguruma-transit`とリポジトリのURLを入れる。
- 応答の`Cache-Control`に従い、指示がなければ7日以上を下限に取得物を再利用する。
- 同時取得は4以下にする。
- 先読みをしない。表示に必要な範囲のタイルだけを取る。

取得物は`data/state/cache/tiles/`へ置く。OSM抽出と同じく、生成物を使い回す作法に合わせる。

### 3. 和文はBIZ UDGothic、字形のない文字だけNoto Sans CJK JP

UD書体は、省いたハネやゲタで字形を単純にし、読みやすさを優先した書体。紙に刷って読む用途に合う。

UDGothicとUDPGothicの違いは詰め組みか等幅かだけ。時刻を縦に並べる紙面では、数字が0.500emで揃うUDGothicを採る。UDPGothicは数字が0.760emと0.630emで揃わず、`8:45`と`9:12`の幅が変わる。

2本ともOFL 1.1。同梱せず、ビルド時に取得する。取得元とハッシュを固定する。

| ファイル | 取得元 | SHA-256 |
|---|---|---|
| BIZUDGothic-Regular.ttf | googlefonts/morisawa-biz-ud-gothic v1.051 | `7d2b48d84ef4e65c9f85bcf65fb1fb41c92b134be641fab6a7141d597c9a92b0` |
| BIZUDGothic-Bold.ttf | 同上 | `c686d1b05b36d98473d98f67e74e96048a5ad6695de143111b8328b78900006e` |
| NotoSansCJKjp-Regular.otf | notofonts/noto-cjk Sans2.004 | `68a3fc98800b2a27b371f2fb79991daf3633bd89309d4ffaa6946fd587f375b5` |

BIZ UDGothicは地点索引の5字（`ệ喱內숙소`）を持たない。その5字はNoto Sans CJK JPで描く。pdfkitはフォントの配列を受け付けないため（実測で`Not a supported font format`）、文字単位で書体を切り替えて描く。行のベースラインは固定し、書体ごとの`ascent`で上端を決める。これをしないと、落とした文字だけ上下にずれる。

太字はNotoへ落とさない。落とすのは字形のない5字だけで、その5字に太字の指定が要る場面はない。

### 4. 折り返しは自前で書く

pdfkitの`text`は禁則処理をしない。幅いっぱいに詰めると行頭に`、`が来る（実測）。40行程度の折り返しを自前で持つ。

- 行頭に置かない文字: `、。，．,.)）］｝」』】〉》〕｣!?！？:;：；%‰°`
- 行末に置かない文字: `(（［｛「『【〈《〔｢`
- 追い出しで行が空になる場合は、溢れを避けて禁則を譲る。

自前で持つ理由は、@react-pdfの自動折り返しが不要なハイフンを入れること（4.3.0で`から-`）、そしてpdfkitに禁則の口がないこと。40行は、代替テキストを捨てるより安い。

### 5. 紙面の寸法

A4縦（595.28pt × 841.89pt）、余白24pt。本文12pt、行送り1.7。見出し16pt。

12ptは16pxに相当する。憲章の「16px未満にしない」を紙面にも通す。

2ページ目の地図は幅539pt（余白を引いた幅）。上半分と下半分で高さ約330ptずつ。見出しと帰属の行を引くと、地図は各300pt程度になる。1536px幅で描けば、300ptに縮めても250dpi相当になり、紙面で注記が読める。

### 6. 失敗したらPDFを返さない

地図のタイル取得に1枚でも失敗したら、PDFを組み立てずにエラー応答を返す。地図の欠けたPDFを地図入りのPDFとして渡さない。

上限時間は地図1枚あたり20秒、全体で25秒。現行のMapLibreは1枚1.8秒だったので、余裕をみてこの値にする。

### 7. puppeteerは開発依存へ移す

PDF生成からは外すが、`scripts/check-button-contrast.mjs`と`scripts/__tests__/skip-link-targets.test.mjs`が実ブラウザを要る。`dependencies`から`devDependencies`へ移す。本番イメージにChromeを入れない。

## Risks / Trade-offs

- [タイル配信元の利用条件違反] → `User-Agent`、7日キャッシュ、同時4以下、先読みなしを実装し、検査で固定する。条件はhttps://operations.osmfoundation.org/policies/tiles/ を参照。
- [タイル配信元の可用性] → 取得できないときはPDFを返さずエラーにする。縮退した地図を刷らない。SLAはないと配信元が明言している。
- [フォント取得の失敗でビルドが止まる] → 取得物をキャッシュし、2回目以降は取得しない。ハッシュが合わないときは止める。代替の書体へ黙って落とさない。
- [外字や珍しい字がNotoでも欠ける] → 現在の地点索引では0件。欠けた場合は空白にせず、欠けを検出して作業記録に残す方針とする。
- [自前の折り返しの不具合] → 禁則と行長を単体テストで固定する。紙面全体はPDFの文字列を取り出して確かめる。
- [表組みの座標計算] → pdfkitに表の仕組みはない。行の高さを文字数から見積もるため、長いメモで重なりうる。メモは2行で切り、省略記号を付ける。

## Migration Plan

1. `pdfkit`を追加し、`puppeteer`を`devDependencies`へ移す。`maplibre-gl`、`@react-pdf/renderer`、`pdf-lib`を削除する。
2. 紙面の組版、地図の合成、フォントの解決、折り返しを`src/lib/pdf/`へ置く。既存の`route-html.ts`と`print-map.ts`は、新しい実装が通ってから消す。
3. `/api/pdf/generate`を新しい描画へ切り替える。エラー応答の形は変えない。
4. Dockerと手順書からChromeを外す。
5. ライセンスの表示を更新する。

戻す場合は、`route.ts`と`package.json`、`package-lock.json`を戻せば元の描画に戻る。データの移行はない。

## Open Questions

なし。
