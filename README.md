# TextRelay

ブラウザだけで端末間のテキストを共有するWebアプリです。ログイン不要。共有コード、受信用URL、QRコードに対応し、共有は10分で失効します。

React / TypeScript / Vite / Hono / Zod / Cloudflare Workers / D1 / Vitest。npmを使用します。

## ローカル開発

Node.js 24 LTSとnpmが必要です。Cloudflareへのログインはローカル開発には不要です。

```sh
npm ci
cp .dev.vars.example .dev.vars
# .dev.vars の RATE_LIMIT_SECRET を openssl rand -hex 32 等で生成した値に変更
npm run db:migrate
npm run dev
```

表示されたlocalhostのURLを開きます。ローカルDBは `.wrangler/state` に永続化されます。別のブラウザから同じURLを開いてコードで受信できます。Clipboard APIはHTTPSまたはlocalhost等のセキュアコンテキストが必要です。

`wrangler.jsonc` のDB IDはローカル用のプレースホルダーです。ローカルDB、テストDB、本番DBは分離されます。`.dev.vars`はGit管理外です。ローカルでブラウザを閉じても、開発サーバーが起動していれば期限内の共有を受信できます。

```sh
npm run typecheck
npm test
npm run test:watch
npm run build
npm run preview
```

テストはローカルのworkerdとD1で動きます。各テスト前にテストDBを初期化します。本番DBにはアクセスしません。先頭ゼロ、コード衝突と再試行上限、同時受信、期限境界、日本語・空白・改行、UTF-8バイト境界、レートリミット、Cron削除等を検証します。

Cronのローカル確認は、マイグレーション後に別途以下で起動して確認できます。

```sh
npx wrangler dev --test-scheduled
curl 'http://localhost:8787/__scheduled?cron=*/5%20*%20*%20*%20*'
```

## API

### POST /api/shares

`Content-Type: application/json`

```json
{ "content": "共有するテキスト\n改行も保持", "oneTime": false }
```

201で `{ "data": { "code", "receiveUrl", "expiresAt", "serverTime", "oneTime" } }` を返します。

### POST /api/shares/retrieve

```json
{ "code": "012345" }
```

または `{ "token": "受信用URLのトークン" }` を送ります。両方の指定はできません。

200で `{ "data": { "content", "expiresAt", "serverTime", "oneTime" } }` を返します。

エラーは `{ "error": { "code": "INVALID_INPUT", "message": "…" } }` で統一しています。

| HTTP | 用途                                                   |
| ---- | ------------------------------------------------------ |
| 400  | 不正なJSON、入力不正、空白だけの本文                   |
| 404  | 不明・期限切れ・受信済みの共有、存在しないAPI          |
| 413  | 本文100,000バイト超過、リクエスト全体650,000バイト超過 |
| 415  | application/json以外                                   |
| 429  | レート制限。Retry-After付き                            |
| 503  | コード発行再試行上限、必須設定不足                     |
| 500  | 想定外の内部障害                                       |

100KBはUTF-8で100,000バイトです。本文をtrimせず保存します。APIはno-store、本文はHTMLとして扱いません。

## データとセキュリティ上の仕様

- Web Cryptoで6桁コードと256ビットの受信用トークンを生成します。コードは棄却法で偏りを避け、DBのUNIQUE制約と最大10回の再試行で衝突に対応します。
- DBにはトークンのSHA-256のみ保存します。受信用URLは `/#/receive/<token>` 形式です。フラグメントをPOST本文へ移して受信し、アドレス欄から除去します。外部QRサービスは使いません。
- URLを開くと自動受信します。一度限りの共有も消費します。自動再試行は行いません。
- 一度限りの取得は `DELETE ... RETURNING` で原子的に取得・削除します。コードとトークンが混在する同時リクエストでも取得成功は最大1件です。
- 通信が切れた場合、サーバーで削除済みなら再取得できません。一度限りは「利用者への確実な到達」を保証するものではありません。
- サーバー時刻で600秒後に失効します。Cronが5分ごとに期限切れ行と古いレート制限カウンターを物理削除します。Cron停止中も期限切れデータは取得不可です。
- D1のバックアップや復旧用データからの即時消去まで保証しません。E2E暗号化はありません。パスワード・APIキー等の機密情報には使用しないでください。
- 登録10回/分、取得20回/分のIP単位・固定時間窓のレート制限です。原子的なD1 UPSERTでWorker間の競合を防ぎ、キーには秘密鍵付きHMACを使います。生のIPは保存しません。
- 本番のIPはCloudflareのCF-Connecting-IPを使います。ローカルでは共通キーです。共用回線では制限も共有され、分散IPによる攻撃を完全に防ぐものではありません。DB書き込みコストを伴うため、公開後の規模に応じて制限値やWAF等を検討してください。
- コードは削除後に再利用される可能性があります。古い6桁コードが別の共有を指す可能性があるため、表示中の期限内だけ利用してください。受信用URLは十分長いランダムトークンです。
- 本文・トークン・SQLの生エラーはログに出力しません。Workersの自動リクエストログも無効にしています。

## GitHub Actions

`.github/workflows/ci.yml` がmainへのpushとPRで型チェック・テスト・ビルドを実行します。

`.github/workflows/deploy.yml` はmainへのpushで自動実行します。型チェック・テスト・ビルドが成功した後、リモートD1マイグレーション、Worker・静的ファイル・Cron・秘密鍵の反映を行います。GitHubのActionsタブからDeployを手動実行（workflow_dispatch）することもできます。同時デプロイは直列化します。実際のデプロイは本リポジトリ作成時には実行していません。

初回の準備：

1. 対象CloudflareアカウントにD1を作成します。名前は `text-relay` にします。CLIを使う場合は `npx wrangler d1 create text-relay`。作成時のDB IDを控えます。
2. GitHubリポジトリの Settings → Secrets and variables → Actions を開きます。Environmentの作成は不要です。
3. 以下のSecretsをRepository secretsに、VariablesをRepository variablesに登録します。
4. mainブランチへpushすると自動デプロイされます。再実行する場合はActionsのDeployをmainブランチで手動実行できます。

| 種別     | 名前                      | 値                                                    |
| -------- | ------------------------- | ----------------------------------------------------- |
| Secret   | CLOUDFLARE_API_TOKEN      | 対象アカウントに限定したデプロイ用APIトークン         |
| Secret   | RATE_LIMIT_SECRET         | `openssl rand -hex 32` 等で生成した32文字以上の秘密鍵 |
| Variable | CLOUDFLARE_ACCOUNT_ID     | CloudflareアカウントID                                |
| Variable | CLOUDFLARE_D1_DATABASE_ID | 作成した本番D1のUUID                                  |

DB IDはActions内で設定ファイルに反映されます。秘密鍵はランナーの一時JSONファイルから `wrangler deploy --secrets-file` で登録し、最後にファイルを削除します。フロントエンドや成果物へ秘密鍵を埋め込みません。RATE_LIMIT_SECRETを変更すると既存IPカウンターのキーが切り替わります。

### APIトークンの権限

現在のCloudflareの細粒度権限では、**新規Worker作成にはWorkers製品スコープのAdmin、既存WorkerへのデプロイにはEditor**が必要です。本ワークフローはD1マイグレーションも実行するため、**D1の書き込み権限（D1 Edit）**も付与してください。対象アカウントを限定します。

従来の権限選択UIではデプロイ用に **Account / Workers Scripts / Edit**、マイグレーション用に **Account / D1 / Edit** を使用します。初回作成後、細粒度トークンを使える場合は対象WorkerのみのEditorへ絞れます。

独自ドメイン・ゾーンのルートは設定していません。workers.devへ配信する構成なのでZoneの権限は不要です。今後Routes/Custom Domainsを変更する場合は対象ZoneのWorkers Routes Writeが追加で必要です。GitHub側は標準GITHUB_TOKENのcontents:readのみで、個人用PATは不要です。

公式資料：[Workers権限](https://developers.cloudflare.com/workers/authorization/)、[D1トークン権限](https://developers.cloudflare.com/fundamentals/api/reference/permissions/)

リモートマイグレーションはDBを変更します。今後の破壊的変更はバックアップと移行手順を別途検討してください。
