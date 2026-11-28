<div align="center">
    <h1>
        <a href="https://kazaguruma-transit.nawashiro.dev" target="_blank">風ぐるま乗換案内</a>
    </h1>
    <a href="https://kazaguruma-transit.nawashiro.dev" target="_blank">
        <img src="src/app/icon.svg" alt="風ぐるまロゴ" />
    </a>
    <p>
        <a href="https://kazaguruma-transit.nawashiro.dev/">
            <img src="https://img.shields.io/website?url=https%3A%2F%2Fkazaguruma-transit.nawashiro.dev" alt="Site-status" />
        </a>
        <a href="LICENSE">
            <img src="https://img.shields.io/badge/license-AGPLv3-purple" alt="License" />
        </a>
        <a href="https://github.com/nawashiro/kazaguruma-transit/pulse">
            <img src="https://img.shields.io/github/commit-activity/m/nawashiro/kazaguruma-transit" alt="Commits-per-month" />
        </a>
    </p>
</div>

障害者・高齢者・支援者を対象に、地域福祉交通を利用した移動計画を支援するウェブアプリケーションです。千代田区地域福祉交通「風ぐるま」利用者向けに、時刻表検索・ほかを提供しています。

> [!NOTE]
> 地域福祉交通とは、大手交通機関が定型な労働者とみなさない人のための移動手段です。

## 受賞

<p align="center">
    <a href="https://odhackathon.metro.tokyo.lg.jp/collection/54/?year=2025" target="_blank">
        <img src="assets/tokyo-award-badge.webp" alt="都知事杯オープンデータハッカソン2025 行政課題解決賞" width="100" height="100" /><br/>
        <b>都知事杯オープンデータハッカソン2025</b><br/>
        行政課題解決賞
    </a>
</p>

## 目的（[constitution](docs/reference/constitution.md) 抜粋）

- ユーザーが必要に応じた目的地を選定できること。
- ユーザーが制約のある手段で無理のない移動計画を得られること。
- ユーザーが移動計画に含まれる障害を事前に得られること。

## 前提

- Git
- Node.js 22.x
- npm

## 初回準備

### Cloneと依存関係

```bash
git clone https://github.com/nawashiro/kazaguruma-transit
cd kazaguruma-transit
git switch dev
npm ci
```

### OSM由来の生成物

地点検索と徒歩距離は、OSMの抽出から作る生成物を使います。生成物はライセンスがコードと異なるため、リポジトリに入れていません。`npm run dev` と `npm start` が起動時に `data/state/` へ作ります。初回だけOSM抽出133MBを取得します。

索引と徒歩ネットワークだけを先に用意するときは、次を実行します。

```bash
npm run prepare-data
```

詳細は[OSM由来の生成物の準備](docs/how-to/prepare-data.md)を参照してください。

### 設定ファイル

記入例は `${filename}.example` のファイルをご覧ください。`app-config.json.example` は開発用の値を持つので、本番用の `app-config.json` はこれをコピーして配布先の値へ書き換えます。

設定ファイルがない場合、非ゼロで終了します。

> [!WARNING]
> `機密性` をご覧ください。
>
> `秘密` をコミットしないでください。`公開` に秘密情報を書かないでください。

| ファイル名            | 機密性 | 説明                                                                                                         |
| --------------------- | ------ | ------------------------------------------------------------------------------------------------------------ |
| `app-config.json`     | 公開   | 本番のクライアント設定です。提供URL、Google Analytics、場所データのURI、会話設定、お知らせ、支援表示を設定します。 |
| `app-config.local.json` | 公開 | 開発のクライアント設定です。`app-config.json.example` をそのままコピーして使います。 |
| `transit-config.json` | 秘密   | GTFS取得URLを設定します。                                                                                    |
| `.env.local`          | 秘密   | 開発サーバーの環境変数です。`PUPPETEER_EXECUTABLE_PATH`（任意、[ローカルのChromeを動かす](docs/how-to/local-chrome.md)を参照）を設定します。地点検索とPDFの地図は外部のAPIキーを使いません。     |
| `.env`                | 秘密   | 本番サーバーの環境変数です。`CLOUDFLARE_TUNNEL_TOKEN`などの秘密値を設定します。開発が目的なら必要ありません。    |

## 開発

ビルド生成物を用意し、開発サーバーを起動します。

```bash
npm run build # サーバー起動にはビルド生成物が必要
npm run dev
```

反復してテストするときは、次のコマンドを使います。

```bash
npm run test:watch
```

経路検索は直通または最大1回乗換の経路を扱います。

## 目的別の文書

| 分類        | 目的                                                                                   |
| ----------- | -------------------------------------------------------------------------------------- |
| how-to      | [Google Analytics設定](docs/how-to/analytics.md)                                       |
| how-to      | [Docker開発・本番構成](docs/how-to/docker-setup.md)                                    |
| how-to      | [ローカルのChromeを動かす](docs/how-to/local-chrome.md)                                |
| how-to      | [SEOの現行実装](docs/how-to/seo-optimization.md)                                       |
| how-to      | [ライセンス情報の更新](docs/how-to/license-page.md)                                    |
| how-to      | [場所データの更新](docs/how-to/update-location-data.md)                                |
| how-to      | [目的地目録の更新](docs/how-to/update-destinations.md)                                 |
| how-to      | [地点索引の更新](docs/how-to/update-geocode-index.md)                                  |
| how-to      | [徒歩ネットワークの更新](docs/how-to/update-walk-network.md)                           |
| reference   | [開発憲章](docs/reference/constitution.md)                                             |
| reference   | [ディスカッションの実装事実](docs/reference/discussion.md)                             |
| reference   | [文書執筆規範](docs/reference/writing-style.md)                                        |
| reference   | [技術スタック](docs/reference/technology-stack.md)                                     |
| reference   | [WCAG 2.2チェックリスト](docs/reference/accessibility/wcag-22-checklist.md)            |
| reference   | [ウェブアクセシビリティ方針](docs/reference/accessibility/web-accessibility-policy.md) |
| explanation | [UI設計の背景](docs/explanation/frontend-design.md)                                    |
| explanation | [Polisに着想を得た合意分析](docs/explanation/polis-consensus-algorithm.md)             |
| explanation | [Polisの理論背景と本アプリの適用範囲](docs/explanation/polis-consensus-whitepaper.md)  |

## Quality Gate

[`.github/workflows/quality-gate.yml`](.github/workflows/quality-gate.yml)は`master`へのpush、`master`を対象とするPull Request、手動実行を検査します。

- Node.js 22.x
- 設定ファイルを一時準備
- `npm ci`
- ESLint
- strict TypeScript
- `npm run build`
- Jest（unitと本番サーバー）
- スキップリンクのブラウザ検証

## ライセンス

本ソフトウェアのライセンスは[AGPL-3.0](LICENSE)です。日本語は[参考訳（非公式）](LICENSE.ja.md)をご覧ください。
