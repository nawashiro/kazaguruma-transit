# Tasks

## 1. 見出しの余白の実装と確認

- [x] 1.1 `NearbyToiletList`の名前行に上下余白のテストを追加し、失敗を確認してから`my-2`を付けて通す
- [x] 1.2 `npm run typecheck`、`npm run lint`、`npm test`を通す
- [x] 1.3 起動中のアプリの場所詳細で、トイレ名の見出しとバッジのルビが重ならないことを目視確認し、確かめた値を`verification.md`へ残す。経路検索結果の`h4`は同じ余白クラスを持つことを表示テストで確認する
- [x] 1.4 `openspec validate toilet-name-heading-margin --strict`と`openspec validate --specs`を通し、仕様と実装が一致することを確認する
