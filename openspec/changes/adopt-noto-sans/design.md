# Design

## Context

動機はproposal.mdを参照。

画面は`body`の`Arial, Helvetica, sans-serif`で組まれ、和文はArialに字形が無いためOSの既定書体へ落ちる。`layout.tsx`はGeist SansとGeist Monoを読み込むが、`body`がArialなのでGeist Sansは本文で使われず、`font-mono`のnpubとコードだけがGeist Monoを使う。

紙面は3本の書体を持つ。BIZ UDGothicのRegular/Boldを主書体とし、字形を持たない文字だけをNoto Sans CJK JP Regularへ回す。文字ごとの振り分けは`text-runs.ts`の`splitRuns`が行い、`baseline.ts`が主書体と副書体を同じベースラインに描く。時刻列は64pt幅、本文は14pt。地図の順番の番号はBoldの字形の輪郭から作る。紙面の書体はビルド時に取得し、SHA-256で固定する。

制約は次のとおり。

- 紙面はPDFKitで組み、実行環境の書体へはフォールバックできない。字形の無い文字は自分で用意するしかない。
- Webの和文は16px以上（憲章）。文字の大きさは変えない。
- ビルドは外部から書体を取得してよいが、実行時に外部のフォントサービスへ要求を出さない。
- 書体の知識のない61歳の利用者1名に、事前説明なしで16pxの比較を見せたところ、Notoの方が読みやすいと評価した（n=1）。この判断を出発点にする。

## Goals / Non-Goals

**Goals:**

- 画面の和文をNoto Sans JPに統一し、OSによる字形の差をなくす。
- 紙面の和文をNoto Sans CJK JPに統一し、BIZ UDGothicと副書体への振り分けを削除する。
- 画面と紙面の書体を同じデザインのNotoにそろえ、ライセンス表記を実態に合わせる。
- 16pxの下限、14ptの本文、64ptの時刻列、2ページ構成、地図の番号の大きさを保つ。

**Non-Goals:**

- 文字の大きさ、行送り、余白、情報の順序を変えること。
- Webに欧文専用の書体を足すこと。Geist Monoはnpubとコード用に残す。
- 紙面に別のフォールバック書体を残すこと。
- 画面の書体をユニバーサルデザイン書体と説明すること。
- データ、API、検索結果の内容を変えること。

## Decisions

### 1. WebはNoto Sans JPの可変フォントを`next/font/google`でself-hostする

`layout.tsx`で`Noto_Sans_JP`を`weight: "variable"`、`subsets: ["latin"]`、`display: "swap"`で読み込み、`--font-noto-sans-jp`を`body`に当てる。`globals.css`の`--font-sans`をNotoのスタックへ変え、`body`のArialを削除する。Geist Sansの読み込みと`--font-geist-sans`を削除し、Geist Monoは残す。

`next/font/google`はビルド時にGoogle FontsのCSSを取り、unicode-rangeで124分割されたwoff2（400と700の比較で計5.22MB、可変でも同じ）を`/_next/static/media`へself-hostする。ブラウザはそのページで使う分割だけを取得する。ホーム相当の文字種では約365KB。`subsets: ["latin"]`で先に読むのは欧文だけで、和文はCSSの到着後に分割を取得する。

- 代替のNoto Sans CJK JP OTF（16.5MB）はunicode-rangeの分割が無く、初回に全部は取得できないため採らない。
- 代替のGoogle Fontsへの`<link>`は実行時の外部要求になるため採らない。
- 代替のBIZ UDGothicは、利用者の比較でNotoが選ばれ、ウェイトが400/700に限られ、欧文が等幅になるため採らない。
- 代替のシステムフォントのスタックは、OSによる字形の差が残るため採らない。

可変フォントにする理由は、配信量が400/700の2本とほぼ同じで、68箇所の`font-medium`と`font-semibold`が本来の500/600で描けるから。Arialでは500が400に、600が700に落ちていた。見た目の変化は目視で確認する。

### 2. 紙面はNoto Sans CJK JPのRegularとBoldにし、副書体を削除する

`fonts.ts`の取得物を`NotoSansCJKjp-Regular.otf`と`NotoSansCJKjp-Bold.otf`の2本にし、BIZ UDGothicの2本を削除する。Regularのハッシュは既存の`68a3fc…375b5`、Boldは`e53dcb0d…af1f76`（Sans2.004）。`font-set.ts`の役割を`regular`と`bold`にし、`PrintFonts`から`fallback`を外す。

`text-runs.ts`の`splitRuns`と`RunFont`を削除し、`baseline.ts`は1本の書体で文字列を描く`drawTextOnBaseline`と`measureText`に置き換える。`typography.ts`の`runsFor`、`widthFunction`の主書体/副書体の分岐、`Fonts`の`fallback`と`primary`を整理する。`route-sheet.ts`と`location-sheet.ts`の呼び出しも同じ形にそろえる。

- 代替としてBIZ UDGothicを副書体に残すと、Notoが持たないのはLatin Extendedの266字だけで、そのために4.6MBと分岐を抱えることになる。データに現れないため採らない。
- 代替として副書体を同じNotoにするのは、分岐が死んだまま残る二重実装になるため採らない。
- 代替として紙面だけBIZを残すのは、proposalの目的（画面と紙面の統一）に反するため採らない。

### 3. 字形の欠けは、豆腐ではなく生成失敗にする

組版に使う書体が字形を持たない文字を含む場合は、PDFを生成せず、その文字のコードポイントを含む日本語のエラーにする。文字の幅を測る`widthFunction`と、文字を描く`drawTextOnBaseline`の両方で同じ判定を使い、測って描けるのに描けない、という食い違いを作らない。掲載データの文字がNotoで覆われることはテストで確かめる。

- 代替の豆腐は、紙面の読めない文字をそのまま刷るため採らない。
- 代替のBIZへのフォールバックは、Notoが持たない文字をBIZもほとんど持たないため採らない。
- 現在の`splitRuns`は、どちらの書体にも無い文字を主書体へ戻して豆腐にしていた。この挙動も同時に置き換える。

### 4. 紙面の寸法は変えず、書体の実測で確認する

Notoの数字は0.555emで均等、時刻の5文字は14ptで38.85ptとなり、64ptの時刻列に収まる。漢字とかなの字面上端は約0.842emで、ルビの帯が使う`INK_ASCENT = 0.88`より低い。文字の送り幅は和文が1emで変わらないため、和文の折り返しは書体で変わらない。変わるのは数字と欧文の幅、字面の見え方、PDFへ埋め込む書体名。

紙面のテストと目視で、次の点を確認する。

- 1ページ目の時刻列、本文、警告、アドバイスの席配分が余白の内側に収まる。
- 2ページ目の地図の番号が16px以上で、丸の内側に収まる。
- 場所のアクセス紙面の見出し、ルビ、地図が崩れない。

### 5. ライセンスはNotoの2エントリにそろえる

`openDataLicenses.json`からBIZ UDGothicを削除する。WebのNoto Sans JP（Google Fonts、OFL 1.1）を追加し、紙面のNoto Sans CJK JPの説明を「BIZ UDGothicが字形を持たない文字を補う書体」から「紙面の本文と見出しに使う書体」へ直す。どちらもOFL 1.1なので、セルフホスト配信で必要なライセンス本文への導線もこの機会に整える。

## Risks / Trade-offs

- **紙面の再レイアウト**: 数字が0.5emから0.555emへ、字面が約3.5%小さくなる。アドバイスの席配分、行数、ページ内の収まりが変わる。→ PDFのテストを通し、直通・乗換・最長の3通りで1ページ目を目視する。要件（16px、14pt、2ページ、余白）は変えず、収まらない場合はテストで検出する。
- **地図の番号の大きさ**: Boldの数字の輪郭が変わり、16pxの下限を割る可能性がある。→ 生成した地図の番号を測り、必要ならマーカーの拡大率だけ調整する。
- **ビルド時の取得**: 紙面は約33.5MB、Webは約5.2MBをビルド時に取得する。取得に失敗するとビルドが失敗する。→ 既存の紙面フォントと同じくハッシュで固定し、失敗を黙って通さない。Webは`next/font`の取得失敗でビルドが止まる。
- **和文の初回表示**: 和文の分割はCSSの到着後に取得するため、一瞬OSの書体で表示される。→ `display: swap`で文字を隠さない。和文の送り幅は1emで変わらないため、折り返しの大きなずれは起きない。
- **字形の欠け**: BIZを外すと、Notoが持たない文字（絵文字など）は生成失敗になる。→ 掲載データの文字を覆うテストを置き、欠けはPDFではなくエラーとして返す。
- **ウェイトの変化**: 500と600が実ウェイトになり、ラベルの見え方が少し変わる。→ 目視で階層とコントラストを確認する。
- **OFLの同梱**: セルフホスト配信はフォントの再配布にあたる。→ ライセンス本文への導線を整え、必要なら全文を同梱する。

## Migration Plan

1. ビルドでNoto Sans CJK JP Boldを取得し、RegularとBoldの2本をキャッシュへ置く。BIZのキャッシュは残っていても読まれない。
2. Webはビルド時にNoto Sans JPの分割を取得してself-hostする。デプロイ後、最初のページ表示からNotoで組まれる。
3. 紙面は次のPDF生成からNotoで組まれる。既存のPDFファイルは変わらない。
4. 問題があればコミットを戻す。紙面のBIZがキャッシュに残っていれば再取得なしで戻せる。

## Open Questions

なし。
