# 印刷用PDFの組版

PDFはブラウザを使わず、サーバーでA4の座標に組みます。1ページ目はルート情報、2ページ目は徒歩経路の地図です。

## 対象と前提

- Node.js 22 系
- `npm install` 済みであること
- ビルド時に外部へフォントを取得できること

## フォントを用意する

和文フォントはリポジトリに含めません。状態の置き場所へ取得します。

```bash
npm run prepare-print-fonts
```

次の3本を `data/state/cache/fonts` へ置きます。取得物はSHA-256で照合します。

| ファイル | 用途 |
| --- | --- |
| `BIZUDGothic-Regular.ttf` | 本文 |
| `BIZUDGothic-Bold.ttf` | 見出しと時刻 |
| `NotoSansCJKjp-Regular.otf` | BIZ UDGothicに字形がない文字 |

`npm run prepare-data` と `npm run build`、`npm test` の前処理でも同じ処理が走ります。2回目以降は取得物を使い回します。

## 紙面を確かめる

テストで紙面の契約を検査します。

```bash
npm run test:unit -- --testPathPattern "pdf/__tests__"
```

確認する内容は次のとおりです。

- A4縦の2ページであること
- 文書の言語が `ja-JP` であること
- 地図に代替テキストがあること
- 1ページ目の文字が12pt以上であること
- 色空間がグレースケールだけであること
- 禁則を守って折り返すこと

テストは `data/state/cache/fonts` のフォントを読みます。フォントがない環境では、紙面のテストだけを飛ばします。

## 地図タイルの扱い

地図は OpenStreetMap の標準ラスタタイルから描きます。配信元の利用条件に従い、次の4点を守ります。

- `User-Agent` にアプリ名と連絡先のURLを入れる
- 応答のキャッシュ指示に従い、読めない場合は7日以上を下限に再利用する
- 同時に取得するタイルを4以下にする
- 先読みをしない

条件の原文は https://operations.osmfoundation.org/policies/tiles/ を参照してください。取得物は `data/state/cache/tiles` に置きます。

## 生成の失敗

タイルを1枚でも取得できないときは、PDFを返さずエラー応答を返します。地図の欠けたPDFを、地図入りのPDFとして渡しません。地図の描画には25秒の上限を設けています。
