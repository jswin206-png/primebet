# Como colocar no ar

1. **Troque a senha do banco** no Neon (Roles > neondb_owner > Reset password).
2. **Crie as tabelas**: cole `neon-setup.sql` no SQL Editor do Neon.
   Se der "already exists", pare e confira a tabela existente (não apague sem backup).
3. **Vercel > Environment Variables**: `DATABASE_URL` (nova string, terminando em `?sslmode=require`),
   `ODDS_API_KEY`, `CRON_SECRET`, `DEMO_MODE=off`, `PIX_DEMO=off`.
4. **GitHub**: envie os arquivos e APAGUE `src/lib/db.ts`. Faça o redeploy e abra `/api/health` (deve dar `{"ok":true}`).
5. Se o modo demo já rodou, limpe no SQL Editor: `DELETE FROM events WHERE source = 'demo';`
6. **Usuário dono**: no `.env` local defina `DATABASE_URL`, `OPERATOR_USERNAME`, `OPERATOR_PASSWORD`, `OPERATOR_ROLE=owner`;
   rode `npm install` e `npx tsx --env-file=.env scripts/create-user.ts`.
7. **Apps Script**: substitua tudo por `google-apps-script/Code.gs`, cadastre `SITE_URL` e `ODDS_API_KEY`
   em Propriedades do script; execute `testarConexao`, `atualizarPreJogo` e `instalarGatilhos`.
