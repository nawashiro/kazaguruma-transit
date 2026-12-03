# Design

## Context

`/usage` と `/beginners-guide` は、どちらも `"use client"` のページコンポーネントである。本文はTSXの要素として直書きされ、共通の `Card` と `PageHeader` を組み合わせている。目次は見出しごとに手で書いた `<a href="#...">` で、各 `Card` の `id` と対応している。画像は `next/image` に幅と高さを数値で渡し、`sizes` は300pxの場合だけを書いた固定文字列である。

制約は次のとおり。

- ページのmetadataは既存の `layout.tsx` にあり、`site-description` の正本を参照している。本文を移してもmetadataは動かさない。
- ルビフル（Rubyful v2）が `.ruby-text` の内側を走査し、`innerHTML` を置き換える。既存の手書き `<ruby>` はこの走査のあとも読める形で残っている。
- `src/components/ui/Card.tsx` は `"use client"` で、`title` に文字列を受ける。サーバーコンポーネントから呼べる。
- `src/app/__tests__/` の契約検査が、`src/app` 配下のTSXを文字列として走査している。とくに `requested-kiss-layout-contract.test.ts` は `src/app/usage/page.tsx` のソースに `sizes` の文字列があることを検査する。
- `.dockerignore` は `*.md` を除外する。Docker 29.9.3 の文書は、このパターンが文脈の直下だけを対象にし、下位ディレクトリのMarkdownは含まれると述べている（[Build context](https://docs.docker.com/build/concepts/context/)）。`Dockerfile.prod` は `COPY . .` のあとに `npm run build` を実行する。

```
いまの /usage
+--------------------------------------------------+
| page.tsx ("use client")                          |
|   PageHeader (見出し・説明)                       |
|   Card 目次        <a href="#basic-usage">       |
|   Card id=basic-usage  <- 手で対応               |
|     text, ol, img(300x533), ...                   |
|   Card id=origin-selection ...                    |
+--------------------------------------------------+
```

## Goals / Non-Goals

**Goals:**

- 本文の変更がMarkdownファイルの編集だけで完結する。
- 目次、アンカー、カードの境界を、見出しの構造から機械的に決める。
- 本文に表示の寸法を持たせず、画像の縦横比を実ファイルから決める。
- 変換の各段階を純粋な関数にし、ファイルを読まずに検査できる。

**Non-Goals:**

- 案内ページ以外の画面（`/award`、`/license`）をMarkdownへ移さない。
- Markdownの全記法を支えない。表、コードブロック、引用、脚注、生のHTMLは扱わない。
- 本文の文章そのものを書き換えない。移すだけにする。
- ルビフルの初期化と設定の保存を変えない。
- ビルド時に別の生成物（JSONや中間ファイル）を残さない。
- 旧来のアンカー（`#basic-usage` など）の後方互換を取らない。転送も別名も作らない。

## Decisions

### D1. Markdownを `content/guides/` に置き、サーバーコンポーネントがビルド時に読む

本文は `content/guides/usage.md` と `content/guides/beginners-guide.md` に置く。ページは `"use client"` を外した非同期のサーバーコンポーネントにし、`readFile` で読む。

h1の見出しと説明は、各ファイル先頭のfrontmatterに置く。

```markdown
---
title: {風|かざ}ぐるま乗換案内の使いかた
description: かんたんに千代田区内を移動するために
---
```

仕様が「見出し、説明、本文」をMarkdownの正本と定めているので、見出しと説明だけをコードに残す案は取らない。frontmatterは `---` で囲んだ `key: value` の並びに限り、YAMLの入れ子と配列は扱わない。`title` と `description` は必須で、欠けたら `GuideContentError` にする。値は本文と同じルビ記法を通す。

metadata（`layout.tsx` の `metadata`）はこのfrontmatterと別に残す。Next.jsのmetadataはビルド時に評価され、`PageHeader` に渡す値とは用途が違う。

`src/app/usage/page.tsx` は動的なAPIを使わないので、Next.js はこのページをビルド時に静的生成する。現在も `.next/server/app/usage.html` が生成されており、静的である点は変わらない。読む処理がビルド時に走るので、ファイルが無ければビルドが失敗する。仕様の「本文が読めないとき」はこの性質で満たす。

代替として、生成物をJSONで置く案（`public/generated/location-data.json` と同じ形）を検討した。Markdownの解析は決定的で軽く、成果物の再生成判定、封筒、キャッシュ無効化を持ち込む理由が無い。ビルドのたびに同じ入力から同じHTMLが出るので、中間成果物は管理の負担だけを増やす。

**却下**: 生成物JSON、`public/` 配下へ置くMarkdown（配信物になる）、`src/` 配下へ置くMarkdown（本文とコードの境界が濁る）。

### D2. `content/` はDockerの文脈に含まれる

`.dockerignore` の `*.md` は文脈の直下だけを除外する。`content/guides/*.md` は下位ディレクトリにあるのでイメージへ入る。根拠はDockerの文書のとおり。

この前提が崩れたときは、`COPY . .` のあとの `npm run build` がファイルを読めずに失敗する。空の本文が静かに配信されることはない。ビルドを失敗させる側に倒してあるので、除外の設定が変わっても気づける。

**却下**: `src/content/` へ置く案。除外の挙動に依存しないが、本文とアプリのコードが同じ木に混ざる。

### D3. 解析は `unified` と `remark-parse` だけを使う

`unified().use(remarkParse)` でmdastを作る。rehypeへは変換しない。Reactの要素はmdastから直接組み立てる。

rehypeを挟まない理由は、生のHTMLを要素として解釈する経路を最初から持たないためである。`remark-parse` はHTMLを `html` ノードとして返す。このノードは文字として描画する。`rehype-raw` を入れなければ、`dangerouslySetInnerHTML` を使う場所も、sanitizeの設定も要らない。

`remark-gfm` も入れない。案内ページに表、打消し線、タスクリストは無い。記法を増やすほど、描画側で扱うノードの種類が増える。

**却下**: `react-markdown`（rehypeとsanitizeを連れてきて、目次のために結局mdastを別に読む）、MDX（TSXが本文へ戻る）、自前の正規表現パーサ（強調とリンクの入れ子で破れる）。

### D4. 扱うノードを閉じ、知らないノードはビルドを失敗させる

描画するのは `root`、`heading`（深さ2と3）、`paragraph`、`text`、`strong`、`emphasis`、`list`、`listItem`、`link`、`image`、`break`、`html` とする。`html` は文字として描画し、その位置を `console.warn` に出す。

`code`、`inlineCode`、`blockquote`、`thematicBreak` は `GuideContentError` を投げる。エラーはファイル名と行番号を持つ。

`remark-gfm` を入れないので、表の記法は表にならない。パイプ記号の並びは段落の文字としてそのまま出る。これはエラーにせず、書いたとおりに表示する。表にしたければ `remark-gfm` を足す判断が別に要る。

`html` を文字として描画するのは仕様のとおり。ただし黙って素通りさせると、書いた人が要素になると思い込んだまま気づかない。警告を出し、`content/guides/*.md` に `html` ノードが無いことを検査で確かめる。

その他の未知のノードを黙って捨てると、書いたのに出ない文章ができる。扱えない記法は、書いた時点で気づける方がよい。

### D5. ルビは `{漢字|かんじ}` とし、テキストノードの段階で展開する

本文のルビは `{風|かざ}` と書く。`{|}` の内側の左が漢字、右が読みである。`\{` と `\}` は文字としての波括弧になる。

展開はmdastの `text` ノードに対して行い、`ruby` という独自のノードを作る。強調やリンクの内側のテキストも同じ規則で展開する。`{` の対応が取れないとき、読みが空のとき、漢字を含まないときはエラーにする。

描画は `<ruby>漢字<rt>かんじ</rt></ruby>` とする。既存のページの手書きルビと同じ形である。

`aria-label` と `role="text"` は付けない。付けるとアクセシブル名が「かざ ぐるまってなに」のように読みだけを先に読む形になり、目次リンクの名前が見出しの文字と食い違う。既存の手書きルビにも付いていない。

**却下**: `<ruby>` をMarkdownの生HTMLとして書く案。D3の判断と衝突する。`[漢字]{かんじ}`（CommonMarkの属性記法の慣習）は、リンク記法の直後に波括弧が来る本文で誤解しやすい。

### D6. 見出しのアンカーは見出しの文字から作り、重複には連番を付ける

見出しの文字を正規化してアンカーにする。日本語の文字はそのまま残す。同じアンカーが2回目以降に現れたら `-2`、`-3` と連番を付ける。

正規化の規則は次に固定する。規則を曖昧にすると、見出しを1文字直しただけでリンクの値が変わる。

- ルビ記法を展開したあとの素の文字を使う。`{風|かざ}ぐるま` の見出しは `風ぐるま…` を原料にする。波括弧と読みを混ぜたアンカーを作らない。
- 空白の連なりを `-` 1つにまとめる。`ふりがなをつける / 消す` は `ふりがなをつける-消す` になる。
- 句読点と記号（`、。，．・「」『』（）！？：；／`）を落とす。末尾の `？` は消える。
- 英字は小文字にする。
- 正規化の結果が空になる見出しは `GuideContentError` にする。空の `id` はページ内のアンカーとして機能しない。

目次と見出しの `id` は同じ関数の戻り値を使う。別々に計算すると、正規化の規則を片方だけ直したときにリンクが切れる。

旧来の `#basic-usage` などのASCIIのアンカーは消える。サイト内でこれらを参照しているのは目次だけで、目次も同時に生成するため、サイト内のリンクは切れない。外部が共有したアンカー付きの直リンクは移動先を失うが、後方互換は対象外とする（利用者の判断）。転送も別名も作らない。

代償として、見出しの文言を変えると外部へ出たアンカーが変わる。フラグメントは計測に含まれない（`src/lib/analytics/useGA.ts` は `page_path` と `page_location` にパスだけを使う）ため、切れたことを計測から知る手段は無い。この性質は受け入れる。

### D7. 節は深度2の見出しで切り、その前の本文は許さない

最初の深度2見出しより前の内容は、`GuideContentError` にする。各節は `Card` で描画し、見出しの文字を `title` に渡す。深度3の見出しはカードの中の `h3` にする。

最初の見出しより前の本文を許すと、カードに入らない文章の置き場所を決める必要が出る。目次は先頭に置くので、本文はすべて節の中にある方が単純である。

### D8. 画像の寸法は `sharp` で測り、表示幅の上限は300pxにする

`sharp` は既存の依存で、GIFの寸法を読める（0.35.5、`metadata()` が `300x533` を返すことを確認した）。`public/` 配下のパスから寸法を読み、モジュール内の `Map` で覚える。同じ画像を複数回置いても読み込みは1回になる。

表示は `next/image` に実寸の幅と高さを渡し、`className="h-auto w-full max-w-[300px]"` で上限を掛ける。上限の300pxは現在の見た目を保つための値で、この値自体に見た目の根拠は無い。狭い画面では `w-full` が効いて列の幅に収まる。

`sizes` は指定しても出力されない。`next/image` は `unoptimized` のとき `sizes` と `srcSet` を捨てる（`next/dist/shared/lib/get-img-props.js` の `generateImgAttrs`）。GIFのアニメーションを保つため `unoptimized` を外さないので、`sizes` による画像選択は元から効いていない。この点は現在の実装と同じで、変えない。

`unoptimized` は残す。GIFの最適化はアニメーションを壊しうるため、既存の指定を変えない。

**却下**: 本文に幅と高さを書く案（仕様に反する）、`image-size` の追加（`sharp` で足りる）。

### D9. 目次はMarkdownに書かず、見出しから作る

目次は先頭の `Card` として描画する。項目は深度2の見出しだけで作る。深度3は目次に載せない。現在の目次も深度2だけを並べている。

### D10. 変換は純粋な関数に分ける

```
content/guides/usage.md
        |
        | readFile (サーバーコンポーネント、ビルド時)
        v
  parseGuide(markdown, { source }) -> GuideDocument   src/lib/guide/parse.ts
        |   frontmatter -> title, description
        |   unified + remark-parse -> mdast
        |   expandRuby(text) -> ruby ノード
        |   slugger でアンカーを決める
        |   未知のノード -> GuideContentError
        v
  { title, description, toc: TocEntry[], sections: GuideSection[] }
        |
        v
  <PageHeader title={...} description={...} />
  <GuideArticle document={...} />                     src/components/guide/
        |   section -> Card(title, id)
        |   image   -> measureImage() -> next/image
        v
  /usage のHTML（静的）
```

`parseGuide` は文字列だけを受け取る。ファイルを読まずに検査できる。`measureImage` だけがファイルシステムへ触れる。

### D11. 既存のソース文字列の検査を、描画結果の検査へ移す

`requested-kiss-layout-contract.test.ts` の画像の検査は、`src/app/usage/page.tsx` のソースに `sizes` の文字列があることを見ている。本文がMarkdownへ出たあと、この検査は空振りする。

検査を、`GuideArticle` を描画して `img` の `sizes`、`width`、`height`、`alt`、`className` を見る形へ移す。ソース文字列ではなく、実際に出る属性を検査する。

## Risks / Trade-offs

- [アンカーの変更でサイト外からの直リンクが切れる] → 仕様の`BREAKING`として記録する。サイト内の参照は目次だけなので、内部リンクは同時に作る目次で保たれる。旧アンカーからの転送は作らない（憲章の「旧経路を保つためだけのフォールバックを追加しない」に従う）。
- [生のHTMLを書いても要素にならない] → `<strong>` と書いた人が意図と違う結果を得る。仕様は生のHTMLを文字として表示すると定めているので、`html` ノードは文字として描画する。同時に、`html` ノードを見つけたら `console.warn` でファイル名と行を出す。ビルドを止めると、本文中で山括弧を使いたい場面まで書けなくなる。警告の有無は `content/guides/*.md` に `html` ノードが無いことを検査で確かめる。
- [ルビ記法の波括弧が本文の記号と衝突する] → `\{` で逃がせる。案内ページの現在の本文に波括弧は無い。衝突したときはビルドが失敗するので、黙って壊れない。
- [sharpがGIFを読めない環境差] → `metadata()` の失敗はビルドの失敗として扱う。寸法を既定値で補わない。
- [300pxの上限が本文の列と無関係に残る] → 現在の見た目を保つための値であることを定数と設計に残す。上限を変えても、目次、節、アンカーは影響を受けない。
- [本文のMarkdownが `.dockerignore` で消える] → `content/` は直下ではないので含まれる。仮に除外が強まればビルドが失敗する。

## Migration Plan

1. `content/guides/*.md` を追加し、現在の本文を移す。この時点ではページはまだTSXのままなので、画面は変わらない。
2. `src/lib/guide/` と `src/components/guide/` を検査とともに追加する。まだページから呼ばない。
3. 2つのページをサーバーコンポーネントに変え、Markdownを読む形へ差し替える。`npx jest` と `npx tsc --noEmit` で確かめる。
4. 契約検査を描画結果の検査へ移し、旧来のソース文字列の検査を消す。
5. `npm run build` と `npm run accessibility` で、`/usage` と `/beginners-guide` のHTML、目次、画像の寸法、キーボード操作を確かめる。

切り戻すのは 3 のコミットを取り消すだけでよい。1 と 2 で足したファイルはページから参照されないので、残っていても画面に影響しない。

## Open Questions

なし。
