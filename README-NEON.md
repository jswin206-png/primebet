# PRIME BET — conexão com Neon

## 1) Preparar o projeto

```bash
npm install
cp .env.example .env
```

No arquivo `.env`, cole a **connection string** do seu projeto no Neon em `DATABASE_URL`.
Mantenha `?sslmode=require` no final da string.

> O projeto já vem com um `.env` de exemplo local. Substitua o `DATABASE_URL` dele pela string do Neon.

## 2) Criar as tabelas no Neon

O `drizzle.config.ts` já lê o `DATABASE_URL` do `.env`.

```bash
npx drizzle-kit push
```

## 3) Criar o usuário operador

No `.env`, preencha temporariamente:

```env
OPERATOR_USERNAME=cambista
OPERATOR_PASSWORD=sua-senha-forte
OPERATOR_NAME=Operador Prime
OPERATOR_ROLE=cambista
OPERATOR_BALANCE=0
```

Depois rode:

```bash
npx tsx --env-file=.env scripts/create-user.ts
```

Depois de criar, remova `OPERATOR_PASSWORD` do `.env`.

## 4) Rodar a aplicação

```bash
npm run dev
```

Acesse `http://localhost:3000` e entre em **Entrar** com o usuário criado.

## 5) Vercel

Na Vercel, em **Settings → Environment Variables**, cadastre:

- `DATABASE_URL` = connection string do Neon
- `ODDS_API_KEY`
- `CRON_SECRET`

Quando o Apps Script estiver enviando jogos e odds reais, defina também:

```env
DEMO_MODE=off
PIX_DEMO=off
```
