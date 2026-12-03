# Tasks

## 1. 経路の行の幅を写真から切り離す

- [x] 1.1 `src/components/features/__tests__/StopTimeDisplay.test.tsx`の`ROUTE_ROW_WIDTH_CLASS`を読み込む断言と、`sm:w-2/3`・`sm:w-72`を持たないことの断言を削る。残した検査が、時刻の`shrink-0`と地点表記の`min-w-0 flex-1`を引き続き確かめることを実行して確認する。
- [x] 1.2 `src/components/features/StopTimeDisplay.tsx`から`ROUTE_ROW_WIDTH_CLASS`の定数と、その解説コメントを削除する。外側の`div`を`flex w-full max-w-xl flex-wrap items-center justify-between gap-2 text-base`にし、1.1の検査が通ることを確認する。
- [x] 1.3 `src/components/features/__tests__/IntegratedRouteDisplay.test.tsx`から`ROUTE_ROW_WIDTH_CLASS`の読み込みと、行が`ROUTE_ROW_WIDTH_CLASS`を持つことの断言を削る。経路のすべての行が`w-full`と`justify-between`を持ち、時刻が右端にあることを確かめる検査に改め、実行して通ることを確認する。

## 2. 経路結果の写真の幅を上限で決める

- [x] 2.1 `src/components/features/__tests__/DestinationFacilitySection.test.tsx`の`w-2/3`と`sizes`の完全一致の断言を、`figcaption`と派生画像の選択を確かめる断言に置き換え、失敗することを確認する。
- [x] 2.2 `src/components/features/LocationImageFigure.tsx`の`compact`を`relative w-full max-w-xs overflow-hidden`にし、`COMPACT_LOCATION_IMAGE_SIZES`を`"320px"`にする。2.1の検査が通ることを確認する。
- [x] 2.3 `src/components/features/__tests__/IntegratedRouteDisplay.test.tsx`の`LocationImageFigure`の検査から、`w-2/3`の断言を削る。`compact`の写真が`max-w-xs`を持ち、`srcset`に生成済みの派生画像が入ることを確かめる検査に改め、実行して通ることを確認する。

## 3. 仕様と実装の照合

- [x] 3.1 `npm run test:unit`を実行し、`StopTimeDisplay`、`IntegratedRouteDisplay`、`DestinationFacilitySection`の検査を含めてすべて通ることを確認する。予期せぬ失敗が出たときは、幅の指定に依存する他の検査を探す。
- [x] 3.2 `openspec validate relax-route-row-width-to-readable-max`と`openspec validate relax-route-row-width-to-readable-max --strict`を実行し、警告なく通ることを確認する。
- [x] 3.3 ビルド済みの結果ページを1280 CSS pxと320 CSS pxで開き、時刻が行の右端にあり、行の幅が本文の列より狭く、写真の幅を変えても行の幅が変わらないことを、要素の矩形で確かめる。確かめた値を作業文書の`verification.md`へ残す。

## Workflow follow-up

- レビューを終えたら、このchangeをarchiveする。
