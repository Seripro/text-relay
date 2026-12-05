# TextRelay

![](2026-12-05-21-48-27.png)

ブラウザだけで端末間のテキストを共有。6桁のコードかQRコードで受信できます。

共有は10分で失効し、期限切れデータは5分おきに削除します。最大100KB。

React + TypeScript / Hono / Cloudflare Workers + D1

## 開発

Node.js 24

```sh
npm ci
printf 'RATE_LIMIT_SECRET=%s\n' "$(openssl rand -hex 32)" > .dev.vars
npm run db:migrate
npm run dev
```

## 検証

```sh
npm run typecheck
npm test
npm run build
```

## デプロイ

CloudflareにD1データベース `text-relay` を作成し、GitHubの **Settings → Secrets and variables → Actions** に以下を登録します。

| 種別     | 名前                        | 値                                          |
| -------- | --------------------------- | ------------------------------------------- |
| Secret   | `CLOUDFLARE_API_TOKEN`      | Workers Scripts・D1の編集権限を持つトークン |
| Secret   | `RATE_LIMIT_SECRET`         | `openssl rand -hex 32` で生成した秘密鍵     |
| Variable | `CLOUDFLARE_ACCOUNT_ID`     | CloudflareアカウントID                      |
| Variable | `CLOUDFLARE_D1_DATABASE_ID` | 本番D1のDatabase ID                         |

`main`へのpushで検証・DBマイグレーション・デプロイが実行されます。
