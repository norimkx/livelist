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
# .env の DATABASE_URL を編集(ローカル PostgreSQL を用意してください)

npm install
npx prisma migrate dev --name init
npm run prisma:seed   # 任意: サンプルデータ投入
npm run dev
```

http://localhost:3000 でダッシュボード、`/events` でライブ記録一覧を確認できます。

## ics カレンダー購読

`GET /api/calendar.ics` が参加記録を iCalendar 形式で返します。ダッシュボードの
「カレンダー購読 (ics)」カードから URL をコピーし、Google カレンダーの
「他のカレンダーを追加 > URL で追加」等に登録してください。落選 (`LOST`) の
記録は配信対象から除外されます。

## Railway へのデプロイ

1. GitHub リポジトリを Railway に接続
2. PostgreSQL プラグインを追加し、`DATABASE_URL` を Web サービスの環境変数に接続
3. `railway.json` の設定により Dockerfile ビルドが自動実行されます
4. コンテナ起動時に `docker-entrypoint.sh` が `prisma migrate deploy` を実行してからアプリを起動します

## ディレクトリ構成

- `app/` — App Router のページ・API ルート・Server Actions
- `components/` — UI コンポーネント (shadcn/ui 風の基礎部品は `components/ui`)
- `lib/` — Prisma クライアント、ics 生成、日時計算などの共有ロジック
- `prisma/` — スキーマとシードスクリプト
