# Tasks

## 1. 警告行と余白の契約をテストで固定する

- [x] 1.1 `src/components/features/__tests__/IntegratedRouteDisplay.test.tsx`に、徒歩距離に「バス停から遠い」の警告があるとき、その行へ`walk-warning-row`クラスが付くこと、階段と坂の警告の行にも付くこと、警告のない徒歩距離の行と「徒歩で移動(Googleマップ)」のリンクには付かないことを確認するテストを追加し、対象テストを実行して失敗することを確かめる
- [x] 1.2 `src/app/__tests__/ruby-accessibility-contract.test.ts`に、`html:not([data-ruby="off"]) .route-result .walk-warning-row`へ上余白を入れるCSS規則があること、ルビOFFではその余白が掛からないことを確認するテストを追加し、対象テストを実行して失敗することを確かめる

## 2. 警告行に余白を実装する

- [x] 2.1 `src/components/features/IntegratedRouteDisplay.tsx`の`WalkLink`で、徒歩距離の行は`hasWalkWarning(walkMeters)`が真のときだけ`walk-warning-row`クラスを付け、階段と坂の警告の行には警告を描くときクラスを付ける。`IntegratedRouteDisplay.test.tsx`の追加したテストが通ることを確認する
- [x] 2.2 `src/app/globals.css`のルビ規則の隣に、`html:not([data-ruby="off"]) .route-result .walk-warning-row`の上余白規則を初期値`0.25rem`で追加する。`ruby-accessibility-contract.test.ts`と既存のルビ契約テストが通ることを確認する

## 3. 実画面で重なりを計測して確定する

- [x] 3.1 現在のソースから画面を起動し、ヘッドレスChromiumで、幅320／390／1024 CSS px、ライト/ダーク、ルビON/OFF、200%拡大の各条件で、経路結果の徒歩区間に「バス停から遠い」・階段・坂道の警告を含む経路を表示する。各警告バッジの`rt`の矩形が直前の行の文字・ルビ・リンクの下線と交差せず、バッジの基底文字がバッジの内側にあることを計測し、不足する場合は`padding-top`の値を調整して同じテストが通ることを確認する
- [x] 3.2 同じ計測で、警告のない徒歩距離の行と徒歩リンクの間隔が変更前の`gap-1`のままであること、ルビOFFでは警告行に追加の余白が付かないこと、警告バッジの高さ・見た目が変わっていないことを確認する
- [x] 3.3 `npm run typecheck`、`npm run lint`、`npm test`を実行し、既存の経路結果・ルビの検査を含めて通ることを確認する
