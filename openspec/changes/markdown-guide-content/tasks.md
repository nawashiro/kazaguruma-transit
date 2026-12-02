# Tasks

## 1. 本文をMarkdownへ移す

- [x] 1.1 `content/guides/usage.md` を追加し、`src/app/usage/page.tsx` の見出し、説明、本文を写す。先頭に `title` と `description` のfrontmatterを置き、見出しは深度2、ルビは `{風|かざ}` の記法、画像は `![代替文字](/images/route.gif)` の形にする。`grep -c "^## " content/guides/usage.md` が5になり、`grep -rn "<ruby>\|<Card\|<p>" content/guides/` が空になることを確かめる
- [x] 1.2 `content/guides/beginners-guide.md` を追加し、`src/app/beginners-guide/page.tsx` の本文を同じ形で写す。`grep -c "^## " content/guides/beginners-guide.md` が6になることを確かめる
- [x] 1.3 `content/guides/README.md` を追加し、frontmatterの `title` と `description`、見出しの深さ、目次の作り方、ルビ記法、使える記法と使えない記法（表、コード、生のHTMLは文字として表示される）、画像の置き方を書く。書いた記法の例が `content/guides/*.md` に実在することを目で確かめる

## 2. Markdownの解析を実装する

- [x] 2.1 `src/lib/guide/__tests__/parse.test.ts` を追加し、frontmatterの `title` と `description` が読めること、深度2見出しの節分け、目次の項目、最初の見出しより前の本文がエラーになること、`code` がエラーになること、表の記法が表にならず文字として残ること、`html` ノードが文字として残ることを書いて失敗させる。`npx jest src/lib/guide` を実行して RED を確かめる
- [x] 2.2 `src/lib/guide/parse.ts` に `parseGuide` を実装し、frontmatterを読み、`unified` と `remark-parse` でmdastを作り、`root`、`heading`、`paragraph`、`text`、`strong`、`emphasis`、`list`、`listItem`、`link`、`image`、`break`、`html` だけを受け付ける。`code` などの未知のノードは `GuideContentError` にする。`npx jest src/lib/guide` が通ることを確かめる
- [x] 2.3 `src/lib/guide/__tests__/ruby.test.ts` を追加し、`{風|かざ}ぐるま` が「風」だけにルビを振ること、`\{` と `\}` が文字として残ること、閉じない波括弧、空の読み、漢字を含まない区間がそれぞれエラーになることを書いて失敗させる。`npx jest src/lib/guide` を実行して RED を確かめる
- [x] 2.4 `src/lib/guide/ruby.ts` に `expandRuby` を実装し、テキストの区間をルビ付きの区間へ分ける。`npx jest src/lib/guide` が通ることを確かめる
- [x] 2.5 `src/lib/guide/__tests__/slug.test.ts` を追加し、見出しの文字からアンカーを作ること、`{風|かざ}ぐるまってなに？` のアンカーが `風ぐるまってなに` になり読みの `かざ` と `？` を含まないこと、空白の連なりが `-` 1つになること、同じ文字の見出しに `-2` の連番が付くこと、正規化した結果が空になる見出しがエラーになることを書いて失敗させる。`npx jest src/lib/guide` を実行して RED を確かめ、`src/lib/guide/slug.ts` を実装して GREEN にする
- [x] 2.6 `src/lib/guide/__tests__/slug.test.ts` に、旧来のアンカー（`basic-usage`、`what-is` など11個）が新しいアンカーに含まれないことを確かめる検査を追加する。`npx jest src/lib/guide` が通ることを確かめ、後方互換を提供しない判断が実装に残っていることを確かめる

## 3. 表示を組み立てる

- [x] 3.1 `src/components/guide/__tests__/GuideArticle.test.tsx` を追加し、節がカードになり見出しの文字をタイトルに持つこと、見出しの文字が節の中で1回だけ出ること、目次が深度2見出しだけを並べ対応するアンカーへリンクすることを書いて失敗させる。`npx jest src/components/guide` を実行して RED を確かめる
- [x] 3.2 `src/components/guide/GuideToc.tsx` と `GuideSection.tsx` を追加し、`GuideArticle` から目次と節を描画する。`npx jest src/components/guide` が通ることを確かめる
- [x] 3.3 `src/components/guide/__tests__/GuideImage.test.tsx` を追加し、実寸を `width` と `height` に渡すこと、`max-w-[300px]` で幅を止め、`h-auto` で縦横比を保つこと、`alt` がMarkdownの代替文字になること、GIFを最適化せず配信することを書いて失敗させる。`npx jest src/components/guide` を実行して RED を確かめる
- [x] 3.4 `src/components/guide/GuideImage.tsx` と `src/lib/guide/image-metadata.ts` を追加し、`sharp` の `metadata()` で寸法を測って `next/image` へ渡す。`npx jest src/components/guide` が通ることを確かめる
- [x] 3.5 `src/components/guide/__tests__/GuideInline.test.tsx` を追加し、強調が `strong` になり、サイト内リンクがアプリ内の遷移になり、サイト外リンクに `target` と `rel` が付き、ルビが `ruby`、`rt`、`aria-label` の構造になることを書いて失敗させる。`npx jest src/components/guide` を実行して RED を確かめ、描画を実装して GREEN にする

## 4. ページを差し替える

- [x] 4.1 `src/app/usage/page.tsx` を `"use client"` の無い非同期コンポーネントに変え、`readFile` で `content/guides/usage.md` を読み、`PageHeader` と `GuideArticle` で描画する。`npx jest src/app/__tests__/page-navigation-contract.test.tsx src/components/layouts` が通り、`npx tsc --noEmit` が通ることを確かめる
- [x] 4.2 `src/app/beginners-guide/page.tsx` を同じ形に変える。`npx tsc --noEmit` と `npx eslint src/app src/components/guide src/lib/guide` が通り、指摘が無いことを確かめる
- [x] 4.3 本文ファイルの読み込みを1か所にまとめる `src/lib/guide/read-guide.ts` を追加し、2ページが同じ経路で読むようにする。ファイルが無いときに `GuideContentError` を投げることを `src/lib/guide/__tests__/read-guide.test.ts` で確かめ、`npx jest src/lib/guide` が通ることを確かめる
- [x] 4.4 `content/guides/*.md` を読み、`html` ノードを含まないことを確かめる検査を `src/lib/guide/__tests__/guide-markdown.test.ts` に追加する。本文ファイルのfrontmatterが `title` と `description` を持ち、深度2見出しが重複しないことを同じ検査で確かめ、`npx jest src/lib/guide` が通ることを確かめる

## 5. 既存の契約検査を移す

- [x] 5.1 `src/app/__tests__/requested-kiss-layout-contract.test.ts` の画像の検査を、`src/app/usage/page.tsx` のソース文字列ではなく `GuideImage` の描画結果を見る検査へ移す。旧い検査を消して `npx jest src/app/__tests__/requested-kiss-layout-contract.test.ts` が通ることを確かめる
- [x] 5.2 `src/app/__tests__/page-layout-contract.test.ts`、`src/components/layouts/__tests__/semantic-layout-contract.test.ts`、`src/app/__tests__/font-size-compliance.test.ts`、`src/app/__tests__/color-compliance.test.ts` を実行し、新しいコンポーネントが既存の構造・文字サイズ・色の契約に違反しないことを確かめる

## 6. 全体を確かめる

- [x] 6.1 `npm test` を実行し、unit と server の両プロジェクトが通ることを確かめる
- [x] 6.2 `npm run build` を実行し、`.next/server/app/usage.html` と `.next/server/app/beginners-guide.html` が生成され、本文、目次、見出しの中身がMarkdownの内容と一致することを確かめる
- [x] 6.3 ビルド済みの `/usage` と `/beginners-guide` のHTMLを検査し、見出しがh1の下にh2だけで並ぶこと、目次の全リンクが実在する `id` を指すこと、画像すべてに `alt` があること、`html` の `lang` が `ja` であることを確かめる。`npm run accessibility` はこの環境では実行できない。Chromeの共有ライブラリ `libatk-1.0.so.0` が無く、PuppeteerのChromeが起動しないため。代替として `src/app/__tests__/color-compliance.test.ts` と `font-size-compliance.test.ts` を実行し、通ることを確かめる
- [x] 6.4 `content/guides/usage.md` の段落を一時的に書き換えて `npm run build` を実行し、その文が `usage.html` にだけ現れ、`beginners-guide.html` に現れないことを確かめる。確認後に書き換えを戻す

## Workflow follow-up

- 実装後、`openspec-sync-specs` で主仕様へ反映するか、`openspec archive` でアーカイブする。
- アーカイブ後、`openspec validate --specs --strict` で `guide-content` が主仕様に入ったことを確かめる。
