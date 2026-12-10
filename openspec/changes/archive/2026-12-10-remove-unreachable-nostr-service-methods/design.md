# Design

## Context

`NostrService` は購読ベースの読み取りと、完了を待つ有限の読み取りを持つ。承認画面と会話一覧は、詳細コーディネータが返すスナップショットを使う形へ移った。移行前のAPIが残り、テストのモックだけが名前を保っている。

到達性は、本番コードからの参照を根とし、各メソッド本文の `this.x(` を辺とする閉包で判定した。20本が閉包の外に落ち、その間の内部呼び出しは3本だけだった。

## Goals / Non-Goals

**Goals:**

- 到達不能な20メソッドと、それに付随する import、型、テスト足場を削除する。
- 有限読みと作成の現行経路を変えない。

**Non-Goals:**

- 外部参照のある12メソッドの変更。
- `DiscussionNdkGateway` のインターフェース変更。

## Decisions

削除は呼び出しの葉から行う。`getApprovedUserDiscussions` は `getAdminApprovalEvents` と `getReferencedUserDiscussions` を呼び、`getPendingUserDiscussions` も `getAdminApprovalEvents` を呼ぶ。先に葉を消し、次に呼び出し元を消す。

型検査を最後の砦にする。`NostrService` は具象クラスとして参照されるため、消したメソッドを呼ぶ箇所が残ればコンパイルで落ちる。型位置の `NostrService["x"]` と動的アクセスが無いことは事前に確認済み。

`createCommunityId` と `getPublicKeyFromPWK` も削除する。前者の `34550:pubkey:dTag` の組み立ては他にも同じ規則があり、重複を残す理由がない。後者は nosskey の型変換で、`PWKBlob` 自体は他のモジュールで使われ続ける。

テストは、モックのプロパティと「呼ばれていない」表明を同時に消す。対象が消えれば表明は意味を失うため、残さない。

## Risks / Trade-offs

- 将来使う予定のAPIを消す可能性がある。到達不能という事実は不要を意味しないが、必要になれば git から戻す。
- ダックタイピングで外から呼ばれている場合、型検査では捕まらない。リポジトリ外の利用は無い前提で、grep と型位置の確認を先に行う。
- テストのモックから名前を消す際、他の表明が同じモックを参照していないか確認する。
