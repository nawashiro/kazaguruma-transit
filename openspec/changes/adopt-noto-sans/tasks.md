# Tasks

## 1. 画面の書体テスト（RED）

- [x] 1.1 `src/app/__tests__/web-typography.test.ts`を追加し、`layout.tsx`が`Noto_Sans_JP`を`weight: "variable"`で読み込み、`globals.css`の`--font-sans`と`body`がNotoを先頭にし、`Arial`とGeist Sansの読み込みが無いことを確かめ、`npx jest src/app/__tests__/web-typography.test.ts`が失敗する（RED）ことを確かめる

## 2. 画面の書体

- [x] 2.1 `src/app/layout.tsx`のGeist Sansを`Noto_Sans_JP`（`weight: "variable"`、`subsets: ["latin"]`、`display: "swap"`）に置き換え、`body`のクラスに`--font-noto-sans-jp`とGeist Monoを残す
- [x] 2.2 `src/app/globals.css`の`--font-sans`をNotoのスタックへ変え、`body`の`Arial`を削除し、`npx jest src/app/__tests__/web-typography.test.ts`が通る（GREEN）ことを確かめる
- [x] 2.3 `npm run dev`を起動し、podmanの`localhost/a11y-chrome:latest`でホームと経路結果を撮影し、和文がNotoで表示され、ルビ、時刻、16pxの文字が崩れず、豆腐が無いことを目視する

## 3. 紙面の書体テスト（RED）

- [x] 3.1 `src/lib/pdf/__tests__/fonts.test.ts`を、Noto Regular/Boldの2本とそれぞれのハッシュを期待する内容に変え、`npx jest src/lib/pdf/__tests__/fonts.test.ts`が失敗する（RED）ことを確かめる
- [x] 3.2 `src/lib/pdf/__tests__/font-set.test.ts`を`regular`と`bold`の2本の期待に変え、`src/lib/pdf/__tests__/print-fonts-availability.test.ts`の「3本」を「2本」に変え、`npx jest src/lib/pdf/__tests__/font-set.test.ts src/lib/pdf/__tests__/print-fonts-availability.test.ts`が失敗する（RED）ことを確かめる
- [x] 3.3 `src/lib/pdf/fonts.ts`の取得物を`NotoSansCJKjp-Regular.otf`と`NotoSansCJKjp-Bold.otf`の2本にし、BoldのSHA-256（`e53dcb0dcb2922e45d01aae1ebd2f382bb81d4229b18b6b883bd170678af1f76`）を固定し、`src/lib/pdf/font-set.ts`の役割を`regular`と`bold`にし、`PrintFonts`から`fallback`を外し、`src/lib/pdf/test-support/print-fonts.ts`の「3本」の説明を2本に直して、3.1と3.2のテストを通す（GREEN）
- [x] 3.4 `npm run prepare-print-fonts`を実行し、`data/state/cache/fonts`にNoto Regular/Boldの2本がそろい、ハッシュが一致することを確かめる（テスト用の`.jest/state`は`DATA_STATE_DIR=.jest/state npx tsx scripts/prepare-print-fonts.ts`で用意する）

## 4. 字形の欠けと副書体の削除（RED→GREEN）

- [x] 4.1 `src/lib/pdf/__tests__/typography.test.ts`に、Notoが字形を持たない文字（`🔍`、U+1F50D）を含む文字列の幅を測ると、そのコードポイントを含むエラーになることを確かめるテストを足し、`npx jest src/lib/pdf/__tests__/typography.test.ts`が失敗する（RED）ことを確かめる
- [x] 4.2 `src/lib/pdf/__tests__/baseline.test.ts`を1本の書体で描く形に置き換え、`src/lib/pdf/__tests__/text-runs.test.ts`の`splitRuns`のテストを削除し、`npx jest src/lib/pdf/__tests__/baseline.test.ts`が失敗する（RED）ことを確かめる
- [x] 4.3 `src/lib/pdf/text-runs.ts`を削除し、`baseline.ts`を`drawTextOnBaseline`と`measureText`に、`typography.ts`の`runsFor`と`widthFunction`の主書体/副書体の分岐を1本に整理し、`route-sheet.ts`と`location-sheet.ts`の呼び出しをそろえて、4.1と4.2のテストを通す（GREEN）
- [x] 4.4 `npx jest src/lib/pdf`を通し、余白、64ptの時刻列、14ptの本文、2ページ構成、地図の番号の大きさという既存の不変条件を満たすことを確かめる。書体の実測で変わる期待値だけを更新し、満たさない場合は版面を直す
- [x] 4.5 `src/lib/pdf/__tests__/baseline.test.ts`で、PDFに埋め込まれる書体がNoto Regular/Boldで、BIZが含まれないことを確かめる
- [x] 4.6 目的地、停留所名、アドバイスのテンプレートに含まれる文字がNotoで覆われることを確かめるテストを追加し、`npx jest src/lib/pdf`を通す

## 5. 紙面の目視

- [x] 5.1 直通、乗換、最長の経路のPDFを生成し、1ページ目を画像にして、時刻列、本文、警告、アドバイスが余白の内側に収まり、停留所名と時刻が14pt以上であることを目視する
- [x] 5.2 同じPDFの2ページ目と場所のアクセス紙面を画像にし、地図の番号が16px以上で丸の内側に収まり、見出し、ルビ、帰属が崩れないことを目視する

## 6. ライセンス

- [x] 6.1 `src/lib/license/openDataLicenses.json`からBIZ UDGothicを削除し、WebのNoto Sans JPのエントリを追加し、Noto Sans CJK JPの説明を紙面用に整え、`npx jest src/lib/license`を通す
- [x] 6.2 SIL Open Font License 1.1の本文を`public/licenses/OFL-1.1.txt`に置き、Notoの2エントリの`licenseUrl`をその同一オリジンのパスに変え、`/license`のリンクから本文が読めることを確かめる
- [x] 6.3 ライセンスページをpodmanの`localhost/a11y-chrome:latest`で撮影し、Notoの2エントリが表示され、BIZが消えていることを目視する

## 7. 統合

- [x] 7.1 `npm run typecheck`、`npm run lint`、`npm test`を通す
- [x] 7.2 `npm run build`を通し、ビルドがWebの分割と紙面の2本を取得し、生成物に同一オリジンのフォントが含まれ、実行時の外部フォント要求が無いことを確かめる
- [x] 7.3 podmanの`localhost/a11y-chrome:latest`でホーム、経路結果、英文を含む議論ページを撮影し、Notoの表示、500/600のウェイト、ルビ、時刻、豆腐の有無を目視する
- [x] 7.4 `grep`で`BIZUDGothic`、`--font-geist-sans`、`Arial`がコード、テスト、現行仕様に残っていないことを確かめる（過去のリリースノートは除く）
- [x] 7.5 `openspec validate adopt-noto-sans --strict`を通す

## Workflow follow-up

- レビューを満たしたあと、この変更をアーカイブし、`web-typography`の主仕様を作成して、`printed-route-sheet`と`printed-location-access-sheet`の主仕様へ差分を反映する。
- リリース時に、画面と紙面の書体変更をリリースノートへ書く。
