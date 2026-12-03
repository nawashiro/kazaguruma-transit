# 意見交換機能リファレンス

意見交換はNostr上で動きます。プロトコルの仕様はここに写さず、原文を参照します。

- [NIP-72: Moderated Communities](https://github.com/nostr-protocol/nips/blob/master/72.md)
- [NIP-25: Reactions](https://github.com/nostr-protocol/nips/blob/master/25.md)
- [NIP-18: Reposts and quote tags](https://github.com/nostr-protocol/nips/blob/master/18.md)
- [NIP-14: Subject tag](https://github.com/nostr-protocol/nips/blob/master/14.md)

保存した原文は[`external-docs/discussion/`](../../external-docs/discussion/)にあります。

## 有効にする条件

`app-config.json`（開発中は`app-config.local.json`）に次を設定します。

- `discussion.enabled`と`discussion.adminPubkey`を設定します。
- 掲載一覧の`discussionListNaddr`を設定します。

`discussion.enabled`を`true`にしても、掲載一覧naddrが無ければ意見交換は有効になりません。両方が揃ってはじめて有効になります。入力例は[`app-config.json.example`](../../app-config.json.example)です。

必須の設定が欠けると設定検証エラーになり、意見交換は有効になりません。リレー設定は読み書きの両方に使います。

## 画面の入口

会話は`/discussions/[naddr]`で開きます。

## モデレーター

会話ごとにモデレーターを申請できます。申請と承認は`/discussions/[naddr]/moderators`で行います。承認できるのは会話の作成者だけです。
