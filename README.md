# LiveList

ライブ・イベントの参加記録を管理する Web アプリケーション。ics 配信で Google
カレンダー / Apple カレンダーと連携でき、Railway への Docker デプロイに対応しています。

## 技術スタック

- Next.js 14 (App Router, TypeScript)
- Tailwind CSS + shadcn/ui 風コンポーネント
- Prisma ORM + PostgreSQL
- Recharts / lucide-react / ics

## ローカル開発

```bash
cp .env.example .env
# .env の DATABASE_URL / SESSION_SECRET / WEBAUTHN_* を編集

docker compose up -d db   # ローカル PostgreSQL を起動 (localhost:5432)

npm install
npx prisma migrate dev
npm run prisma:seed   # 任意: サンプルデータ投入
npm run dev
```

アプリ本体の動作確認は常に Docker イメージ経由で行います
(Railway と同じ Dockerfile ビルド、`http://localhost:3000` で起動)。

```bash
docker compose up --build   # db + app をまとめて起動
```

http://localhost:3000 の `/register` で最初のユーザー(自動的にAdminになります)を登録してください。
`/events` でライブ記録一覧を確認できます。

## ログイン・ユーザー管理

パスキー(WebAuthn)による認証で、ユーザーごとにデータが分離されます。新規登録は
Adminが発行した招待リンク(`/register?invite=...`)経由のみで、最初の1人だけは
招待なしで登録でき自動的にAdminになります。Adminは `/admin` から招待リンクの発行・
ユーザーのロック・削除ができます。各ユーザーは `/settings` からパスキーの追加・
リカバリーコードの発行・アカウント削除ができます。パスキー紛失時は `/login` の
「パスキーを紛失した場合はこちら」からリカバリーコードで復旧できます。

未ログインでアクセスすると `/login` にリダイレクトされます。ics カレンダー配信
(`/api/calendar/[token].ics`、ユーザーごとの推測不可能なURL)はカレンダーアプリが
購読できるよう認証対象外です。

## ics カレンダー購読

`GET /api/calendar/[token].ics` がそのユーザーの参加記録のみを iCalendar 形式で
返します。`/settings` の「カレンダー配信 (ics)」からURLをコピーし、Google
カレンダーの「他のカレンダーを追加 > URL で追加」等に登録してください。すべての
チケット状況の記録が配信対象になります。URLは再発行(ローテーション)できます。

## AI 連携 (REST API / MCP)

AI アシスタントやスクリプトからイベントの一覧取得・登録・編集ができます (削除は
画面からのみ)。`/settings` の「AI連携 (APIトークン)」で用途ごとにトークンを発行し
(最大10個、発行時に一度だけ表示)、`Authorization: Bearer <トークン>` ヘッダーで
認証します。トークンを削除すると即座に使えなくなり、Admin がユーザーをロックした
場合も同様です。

**MCP** (Claude Code / Claude Desktop など): Streamable HTTP の `POST /api/mcp`。

```bash
claude mcp add --transport http livelist https://<ドメイン>/api/mcp \
  --header "Authorization: Bearer ll_..."
```

ツール: `list_events` / `get_event` / `create_event` / `update_event` / `list_venues`

**REST**:

| メソッド | パス | 内容 |
| --- | --- | --- |
| GET | `/api/v1/events` | 一覧 (`query`, `from`, `to`, `venue`, `ticketStatus`, `eventStatus` (`NONE` = 予定どおり), `sort`, `limit`) |
| POST | `/api/v1/events` | 登録 (`title`, `eventDate`, `venue` 必須) |
| GET | `/api/v1/events/:id` | 1件取得 |
| PATCH | `/api/v1/events/:id` | 部分更新 (省略したフィールドは維持、`null` でクリア) |
| GET | `/api/v1/venues` | 登録済みの会場名一覧 |

```bash
curl -X POST https://<ドメイン>/api/v1/events \
  -H "Authorization: Bearer ll_..." -H "Content-Type: application/json" \
  -d '{"title":"TOUR 2026","eventDate":"2026-12-24","venue":"日本武道館","startTime":"18:00"}'
```

`eventDate` は JST の暦日 `YYYY-MM-DD`、時刻は `HH:mm`。成功時は `{"data": ...}`、
失敗時は `{"error": "...", "fieldErrors": {...}}` を返します。未知のフィールドは
エラーになります。終演の日跨ぎ判定や、金額入力時の枚数補完などは画面のフォームと
同じく自動で行われます。

## Railway へのデプロイ

1. GitHub リポジトリを Railway に接続
2. PostgreSQL プラグインを追加し、`DATABASE_URL` を Web サービスの環境変数に接続
3. `SESSION_SECRET` に強力なランダム値、`WEBAUTHN_RP_ID`/`WEBAUTHN_ORIGIN` に実際の
   デプロイドメインに一致する値を設定(`.env.example` のコメント参照)
4. `railway.json` の設定により Dockerfile ビルドが自動実行されます
5. コンテナ起動時に `docker-entrypoint.sh` が `prisma migrate deploy` を実行してからアプリを起動します

## ディレクトリ構成

- `app/` — App Router のページ・API ルート・Server Actions
- `components/` — UI コンポーネント (shadcn/ui 風の基礎部品は `components/ui`)
- `lib/` — Prisma クライアント、ics 生成、日時計算などの共有ロジック
- `prisma/` — スキーマとシードスクリプト
