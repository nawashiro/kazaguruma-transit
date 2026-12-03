# Tasks

## 1. 紙面の地点の行

- [x] 1.1 `src/lib/pdf/__tests__/route-sheet.test.ts`へ、出発地と目的地の行が役割の語・地点表記・住所を1行に組み、住所だけの行を作らないことを確かめる検査を加え、失敗することを確認する。
- [x] 1.2 `src/lib/pdf/route-sheet.ts`の`buildTimelineRows`で、地点の行の`title`に住所を続け、`details`から住所の`textBlock`を外す。1.1の検査が通ることを確認する。
- [x] 1.3 住所のない地点表記で余分な空白が残らないこと、および最も長い組み合わせ（乗換1回、警告6件、アドバイス2件、折り返す停留所名）で1ページ目の文字の下端が余白の内側にあることを、既存の検査と新しい検査で確認する。

## 2. 紙面の乗換の乗車の行

- [x] 2.1 `src/lib/pdf/__tests__/route-sheet.test.ts`の「乗換の停留所名を1度だけ組み、待ち時間を分で示す」を、降車と乗車の行に停留所名が1度ずつ出ることを確かめる検査へ改める。同じファイルへ、乗換の乗車の行が`乗車 <乗換の停留所名>`を組み、路線名を次の行に置くことを確かめる検査を加え、失敗することを確認する。
- [x] 2.2 `src/lib/pdf/route-sheet.ts`で、乗換の乗車の行の`title`を`乗車 ${transfer.transferStop.stopName}`にし、路線名を`details`の`textBlock`へ移す。2.1の検査が通ることを確認する。
- [x] 2.3 乗換のある経路で、降車、乗換、乗車、降車の順と、待ち時間の表示が変わらないことを既存の検査で確認する。

## 3. 結果ページの行の幅と時刻の位置

- [x] 3.1 `src/components/features/__tests__/StopTimeDisplay.test.tsx`へ、行の右端が広い画面で写真の右端に揃い、幅が写真より狭くなることを確かめる検査を加え、失敗することを確認する。
- [x] 3.2 `src/components/features/StopTimeDisplay.tsx`の外側の`div`の幅を`sm:w-72`から、写真の幅から丸の列と余白を引いた`ROUTE_ROW_WIDTH_CLASS`へ変え、地点の列を`flex-1`のまま残す。3.1の検査が通ることを確認する。
- [x] 3.3 `src/components/features/__tests__/IntegratedRouteDisplay.test.tsx`へ、経路のすべての行が`ROUTE_ROW_WIDTH_CLASS`を持ち、`justify-between`で時刻を右端に置くことを確かめる検査を加え、通ることを確認する。

## 4. 目的地の施設情報の見出しの大きさ

- [x] 4.1 `src/components/features/__tests__/BarrierAccessibility.test.tsx`へ、`headingLevel="h2"`の見出しが`text-xl`、`headingLevel="h3"`の見出しが`text-lg`になることを確かめる検査を加え、失敗することを確認する。
- [x] 4.2 `src/components/features/BarrierAccessibility.tsx`の`SectionHeading`で、`level`に応じて`text-xl`と`text-lg`を切り替える。4.1の検査が通ることを確認する。
- [x] 4.3 `src/components/features/__tests__/DestinationFacilitySection.test.tsx`と場所詳細の検査で、施設名の`h2`が20px、結果ページの`車いす情報`が18px、施設詳細の`車いす情報`が20pxのままであることを確認する。

## 5. 麹町出張所の掲載

- [x] 5.1 交通DBの停留所を用意したうえで`npm run update-destinations`を実行し、標準エラーに`追加: urn:uuid:01a22420-b243-7834-8f5a-3c2bcf97645b`が出て、`削除:`と`掲載解除:`が出ないことを確認する。
- [x] 5.2 `data/destinations.json`で、麹町出張所のentryが`includeInRouteForm: true`と、24m前後の`walkToStopMeters`を持つことを確認する。entryが91件から92件、`includeInRouteForm: true`が29件から30件になることを確かめる。
- [x] 5.3 `npm run build`を実行し、`public/generated/location-data.json`で場所が91件から92件、「役場支所及び出張所」の掲載が5件から6件、掲載の全体が29件から30件、カテゴリが6件のままであることを確認する。
- [x] 5.4 `docs/how-to/update-location-data.md`の件数の目安を、ビルド後の実測に合わせて直す。現在の記述は場所91件・掲載36件・カテゴリ9件で、実際の生成物とずれている。

## 6. 統合の確認

- [x] 6.1 `npm run test:unit`と`npm run test:server`を実行し、既存の検査を含めて通ることを確認する。
- [x] 6.2 `docs/how-to/printed-pdf.md`の紙面の確認項目を、地点の行の住所と乗換の乗車の行の変更に合わせて直す。
- [x] 6.3 開発サーバーで、麹町出張所を目的地に選んだ経路の結果ページを開き、時刻の右端と写真の右端が複数の画面幅で一致すること、`車いす情報`の文字の大きさをブラウザの算出値で確かめる。あわせて「よく利用される施設から選択」の「役場支所及び出張所」に麹町出張所が出ることを確認する。

## Workflow follow-up

- レビューを終えたら、このchangeをarchiveする。
